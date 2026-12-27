/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { doc, getDoc, setDoc, deleteDoc, collection, onSnapshot, query, limit } from 'firebase/firestore';
import { auth, db } from './services/firebase/config';
import { UserProfile, Conversation, StatusType, StatusItem, NotificationItem, isUserAdmin, ChatMessage } from './types';
import { INITIAL_USER, INITIAL_CONVERSATIONS, INITIAL_NOTIFICATIONS } from './services/seed/initialData';
import { MessageSquare, Plus, Sparkles, ShieldCheck, Lock } from 'lucide-react';

// Layout & Navigation Components
import { Header } from './components/Header';
import { BottomNav } from './components/BottomNav';
import { CreateMenuModal } from './components/CreateMenuModal';

// Features
import { AuthModal } from './features/auth/AuthModal';
import { EditProfileModal } from './features/profile/EditProfileModal';
import { ChatList } from './features/chat/ChatList';
import { ChatRoom } from './features/chat/ChatRoom';
import { GroupChatRoom } from './features/chat/GroupChatRoom';
import { StartNewChatModal } from './features/chat/components/StartNewChatModal';
import { AppLockScreen } from './features/chat/components/AppLockScreen';
import { CreateStatusModal } from './features/status/CreateStatusModal';
import { ShopMarketplace } from './features/shop/ShopMarketplace';
import { ProfileView } from './features/profile/ProfileView';
import { DiscoverView } from './features/discover/DiscoverView';
import { EventsView } from './features/events/EventsView';
import { JobsView } from './features/jobs/JobsView';
import { RideRequestView } from './features/transport/RideRequestView';
import { WalletView } from './features/payments/WalletView';
import { CommunityView } from './features/communities/CommunityView';
import { AIAssistantModal } from './features/ai/AIAssistantModal';
import { VideoCallScreen } from './features/calls/VideoCallScreen';
import { FloatingCallBubble } from './features/calls/FloatingCallBubble';
import { IncomingCallNotification } from './features/calls/IncomingCallNotification';
import { webrtcService, WebRTCCallData } from './services/calls/webrtcService';
import { ChatSyncService } from './services/chat/chatSyncService';
import { NotificationsView } from './features/notifications/NotificationsView';
import { AdminDevPanel } from './features/admin/AdminDevPanel';
import { BroadcastBanner } from './components/BroadcastBanner';
import { userService } from './services/user/userService';
import { friendshipService, normalizeUserId, matchesUser, ADMIN_CANONICAL_ID, SAVEGAMOUR_CANONICAL_ID, buildCanonicalConversationId } from './services/user/friendshipService';
import { presenceService, isUserOnline } from './services/user/presenceService';
import { ZeniaMiniPlayer } from './components/ZeniaMiniPlayer';
import { NotificationHeadsUpBanner } from './components/NotificationHeadsUpBanner';
import { pushNotificationService } from './services/notifications/pushNotificationService';
import { isDemoModeActive, userDirectoryService } from './services/user/userDirectoryService';
import { MobileOnboardingView } from './features/onboarding/MobileOnboardingView';

export default function App() {
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(() => {
    const saved = localStorage.getItem('zenia_active_user');
    if (saved) {
      try {
        const u = JSON.parse(saved);
        if (u && (u.id === 'user_fresh_kk' || u.id === 'current_user_id' || u.email === 'amytzee@gmail.com')) {
          const canonical = { ...INITIAL_USER, ...u, id: ADMIN_CANONICAL_ID, email: 'amytzee@gmail.com' };
          localStorage.setItem('zenia_active_user', JSON.stringify(canonical));
          return canonical;
        }
        return u || null;
      } catch {
        return null;
      }
    }
    return null;
  });

  // Safe fallback representation for read-only child components when browsing as guest
  const activeUser: UserProfile = currentUser || {
    id: 'guest',
    displayName: 'Mgeni (Guest)',
    username: 'guest',
    email: '',
    accountType: 'personal',
    verified: false,
    followersCount: 0,
    followingCount: 0,
    postsCount: 0,
    isOnline: false,
  };

  const [activeTab, setActiveTab] = useState<string>('chats');
  const [activeConversation, setActiveConversation] = useState<Conversation | null>(null);

  // Helper to purge any conversations with deleted users
  const filterDeletedConversations = (convList: Conversation[]) => {
    if (!Array.isArray(convList)) return [];
    return convList.filter((c) => {
      if (!c) return false;
      if (c.isGroup) return true;
      const participants = Array.isArray(c.participants) ? c.participants : [];
      const hasDeleted = participants.some((p) => userService.isIdentifierDeleted(p));
      return !hasDeleted;
    });
  };

  // User-scoped conversations: In clean mode, starts clean (empty); in demo mode, loads demo conversations
  const [conversations, setConversations] = useState<Conversation[]>(() => {
    const saved = localStorage.getItem('zenia_active_user');
    if (saved) {
      try {
        const user = JSON.parse(saved);
        if (user && user.id) {
          const userConvs = localStorage.getItem(`zenia_user_conversations_${user.id}`);
          if (userConvs) return filterDeletedConversations(JSON.parse(userConvs));
        }
      } catch {}
    }
    return isDemoModeActive() ? filterDeletedConversations(INITIAL_CONVERSATIONS) : [];
  });

  // Listen to global user deletion events
  useEffect(() => {
    const unsub = userService.subscribe(() => {
      setConversations((prev) => filterDeletedConversations(prev));
      setActiveConversation((curr) => {
        if (curr && !curr.isGroup && curr.participants?.some((p) => userService.isIdentifierDeleted(p))) {
          return null;
        }
        return curr;
      });
    });
    return unsub;
  }, []);

  // Sync conversations with currentUser
  useEffect(() => {
    if (!currentUser) {
      setConversations(isDemoModeActive() ? filterDeletedConversations(INITIAL_CONVERSATIONS) : []);
    } else {
      try {
        const userConvs = localStorage.getItem(`zenia_user_conversations_${currentUser.id}`);
        if (userConvs) {
          setConversations(filterDeletedConversations(JSON.parse(userConvs)));
        } else {
          const normCurrent = normalizeUserId(currentUser.id);
          const relevant = INITIAL_CONVERSATIONS.filter((c) =>
            Array.isArray(c?.participants) &&
            c.participants.some(
              (p) => p === currentUser.id || normalizeUserId(p) === normCurrent
            )
          );
          const fallback =
            relevant.length > 0
              ? relevant
              : currentUser.id === INITIAL_USER.id && isDemoModeActive()
              ? INITIAL_CONVERSATIONS
              : [];
          setConversations(filterDeletedConversations(fallback));
        }
      } catch {
        setConversations(
          currentUser.id === INITIAL_USER.id && isDemoModeActive()
            ? filterDeletedConversations(INITIAL_CONVERSATIONS)
            : []
        );
      }
    }
  }, [currentUser?.id]);

  // Live real-time listener for conversation updates across Firestore, browser tabs, and user switches
  useEffect(() => {
    if (!currentUser || currentUser.id === 'guest_user') return;

    // 1. Subscribe to Firestore real-time conversations for this user
    const unsubFirestore = ChatSyncService.subscribeUserConversations(
      currentUser.id,
      currentUser.email,
      (remoteConvs) => {
        setConversations(filterDeletedConversations(remoteConvs));
      }
    );

    const handleStorageUpdate = (e: StorageEvent) => {
      if (e.key === `zenia_user_conversations_${currentUser.id}` && e.newValue) {
        try {
          setConversations(filterDeletedConversations(JSON.parse(e.newValue)));
        } catch (_) {}
      }
    };
    const handleCustomUpdate = () => {
      try {
        const userConvs = localStorage.getItem(`zenia_user_conversations_${currentUser.id}`);
        if (userConvs) {
          setConversations(filterDeletedConversations(JSON.parse(userConvs)));
        }
      } catch (_) {}
    };

    window.addEventListener('storage', handleStorageUpdate);
    window.addEventListener('zenia_conversations_updated', handleCustomUpdate);
    return () => {
      unsubFirestore();
      window.removeEventListener('storage', handleStorageUpdate);
      window.removeEventListener('zenia_conversations_updated', handleCustomUpdate);
    };
  }, [currentUser?.id, currentUser?.email]);

  // Persist conversations for the current user
  useEffect(() => {
    if (currentUser) {
      try {
        localStorage.setItem(
          `zenia_user_conversations_${currentUser.id}`,
          JSON.stringify(conversations)
        );
      } catch {}
    }
  }, [conversations, currentUser?.id]);

  // Active presence heartbeat manager: Emits pulse every 45s while user is active
  useEffect(() => {
    if (currentUser?.id && currentUser.id !== 'guest') {
      presenceService.startHeartbeat(currentUser.id);
      return () => {
        presenceService.stopHeartbeat(currentUser.id);
      };
    }
  }, [currentUser?.id]);

  // Modals & Subscreens
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [isEditProfileOpen, setIsEditProfileOpen] = useState(false);
  const [isCreateMenuOpen, setIsCreateMenuOpen] = useState(false);
  const [isNewChatModalOpen, setIsNewChatModalOpen] = useState(false);
  const [isAIOpen, setIsAIOpen] = useState(false);
  const [isAdminOpen, setIsAdminOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [discoverPeopleFilter, setDiscoverPeopleFilter] = useState<'all' | 'friends' | 'requests'>('all');
  const [activeCallSession, setActiveCallSession] = useState<{
    type: 'video' | 'voice';
    callId?: string;
    remoteUserId?: string;
    remoteName: string;
    remoteAvatar?: string;
    subtitle?: string;
    isIncoming?: boolean;
    incomingCallData?: WebRTCCallData;
  } | null>(null);
  const [incomingCall, setIncomingCall] = useState<WebRTCCallData | null>(null);
  const [isCallMinimized, setIsCallMinimized] = useState<boolean>(false);
  const [minimizedCallMuted, setMinimizedCallMuted] = useState<boolean>(false);
  const [minimizedCallSeconds, setMinimizedCallSeconds] = useState<number>(0);

  // Timer for minimized floating call duration
  useEffect(() => {
    if (!activeCallSession) {
      setMinimizedCallSeconds(0);
      return;
    }
    const timer = setInterval(() => {
      setMinimizedCallSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [activeCallSession]);

  // Subscribe to real-time incoming WebRTC calls via Firestore and BroadcastChannel
  useEffect(() => {
    if (!activeUser || !activeUser.id) return;
    const unsubscribe = webrtcService.subscribeIncomingCalls(
      activeUser,
      (callData) => {
        // Ignore if we are the caller or already on an active call
        if (callData.callerId === activeUser.id || matchesUser(activeUser.id, callData.callerId)) return;
        if (activeCallSession) return;
        setIncomingCall(callData);
      },
      activeUser.email
    );
    return () => unsubscribe();
  }, [activeUser.id, activeUser.email, activeCallSession]);
  const [createStatusType, setCreateStatusType] = useState<StatusType | 'ai' | null>(null);
  const [customStatuses, setCustomStatuses] = useState<StatusItem[]>(() => {
    try {
      const raw = localStorage.getItem('zenia_custom_statuses');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  // Real-time Firestore sync for status updates (persisted across accounts/devices)
  useEffect(() => {
    try {
      const statusesRef = query(collection(db, 'statuses'), limit(100));
      const unsub = onSnapshot(
        statusesRef,
        (snapshot) => {
          if (!snapshot.empty) {
            const list: StatusItem[] = [];
            snapshot.forEach((docSnap) => {
              const data = docSnap.data() as StatusItem;
              if (!data.expiresAt || new Date(data.expiresAt).getTime() > Date.now()) {
                list.push({ ...data, id: docSnap.id });
              }
            });
            if (list.length > 0) {
              setCustomStatuses(list);
              try {
                localStorage.setItem('zenia_custom_statuses', JSON.stringify(list));
              } catch (_) {}
            }
          }
        },
        (err) => {
          console.warn('Firestore statuses sync notice:', err);
        }
      );
      return () => unsub();
    } catch (_) {}
  }, []);
  const [isAppLocked, setIsAppLocked] = useState<boolean>(false);
  const [authPromptReason, setAuthPromptReason] = useState<string | null>(null);
  const [authInitialMode, setAuthInitialMode] = useState<'signin' | 'signup'>('signup');
  const [appToast, setAppToast] = useState<string | null>(null);
  const [showOnboarding, setShowOnboarding] = useState<boolean>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('onboarding') === '1') return true;
      const hasSavedUser = Boolean(localStorage.getItem('zenia_active_user'));
      if (!hasSavedUser) return true;
      return localStorage.getItem('zenia_onboarding_completed') !== 'true';
    } catch {
      return true;
    }
  });

  const handleCompleteOnboarding = (action: 'explore' | 'signin' | 'signup' = 'explore') => {
    if (action === 'signin') {
      setAuthPromptReason(null);
      setAuthInitialMode('signin');
      setIsAuthOpen(true);
      return;
    }
    if (action === 'signup') {
      setAuthPromptReason(null);
      setAuthInitialMode('signup');
      setIsAuthOpen(true);
      return;
    }
    // Only authenticated users can dismiss onboarding into the main app
    if (!currentUser) {
      setAuthPromptReason('Tafadhali ingia au jisajili kwanza ili kuingia kwenye Zenia.');
      setAuthInitialMode('signup');
      setIsAuthOpen(true);
      return;
    }
    try {
      localStorage.setItem('zenia_onboarding_completed', 'true');
    } catch {}
    setShowOnboarding(false);
    setActiveTab('chats');
  };

  useEffect(() => {
    if (!appToast) return;
    const timer = setTimeout(() => setAppToast(null), 3800);
    return () => clearTimeout(timer);
  }, [appToast]);

  const currentUserRef = useRef(currentUser);
  currentUserRef.current = currentUser;
  const conversationsRef = useRef(conversations);
  conversationsRef.current = conversations;

  // Listen to interactive Push Notification action clicks (Jibu, Angalia, Kubali, Kataa)
  useEffect(() => {
    const unsub = pushNotificationService.onAction(async (action, payload) => {
      if (action === 'reply_sent' && payload.data?.replyText) {
        const text = payload.data.replyText.trim();
        const current = currentUserRef.current;
        const convId =
          payload.data.conversationId ||
          (payload.data.senderId && current ? buildCanonicalConversationId(current.id, payload.data.senderId) : null);
        const recipientId = payload.data.senderId;

        if (current && current.id !== 'guest' && convId) {
          const replyMsg: ChatMessage = {
            id: `msg_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
            conversationId: convId,
            senderId: current.id,
            senderName: current.displayName || 'Mimi',
            senderAvatar: current.photoURL || undefined,
            text,
            createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            status: 'sent',
            messageType: 'text',
          };

          await ChatSyncService.sendMessage(convId, replyMsg, {
            participants: [current.id, recipientId || ''],
            lastMessage: text,
            lastMessageType: 'text',
            lastMessageSenderId: current.id,
            updatedAt: 'Sasa hivi',
          });

          setAppToast(`Jibu limetumwa kikamilifu: "${text}" ✅`);
        } else {
          setAppToast(`Jibu limetumwa kwa ${payload.data.sender || 'mtumiaji'}: "${text}"`);
        }
      } else if (action === 'view') {
        const current = currentUserRef.current;
        const convs = conversationsRef.current;
        const convId =
          payload.data?.conversationId ||
          (payload.data?.senderId && current ? buildCanonicalConversationId(current.id, payload.data.senderId) : null);

        if (convId || payload.tag?.includes('chat') || payload.mode === 'lock_screen') {
          setActiveTab('chats');
          if (convId) {
            const found = convs.find(
              (c) => c.id === convId || (payload.data?.senderId && c.participants?.includes(payload.data.senderId))
            );
            if (found) {
              setActiveConversation(found);
            } else if (payload.data?.senderId && current) {
              const partnerId = String(payload.data.senderId);
              const newConv: Conversation = {
                id: convId,
                participants: [current.id, partnerId],
                participantDetails: {
                  [partnerId]: {
                    id: partnerId,
                    displayName: payload.title || 'Mwanachama wa Zenia',
                    photoURL: payload.image || '',
                  },
                },
                lastMessage: payload.body || '',
                updatedAt: 'Sasa hivi',
                unreadCount: 0,
                isGroup: false,
              };
              setActiveConversation(newConv);
            }
          }
        } else if (payload.tag?.includes('wallet')) {
          setActiveTab('wallet');
        } else if (payload.tag?.includes('market')) {
          setActiveTab('shop');
        } else {
          setIsNotificationsOpen(true);
        }
      } else if (action === 'accept') {
        setAppToast('Ombi limekubaliwa kikamilifu! ✅');
      } else if (action === 'reject') {
        setAppToast('Ombi limekataliwa.');
      }
    });

    return () => unsub();
  }, []);

  const requireAuthToChat = (
    actionDescription?: string,
    preferMode: 'signin' | 'signup' = 'signup'
  ) => {
    setAuthPromptReason(
      actionDescription ||
        'Ili uweze kuchati na kutuma ujumbe, tafadhali jisajili kama huna akaunti au ingia kama tayari unayo akaunti.'
    );
    setAuthInitialMode(preferMode);
    setIsAuthOpen(true);
  };

  const handleStartCallFromConversation = (
    type: 'video' | 'voice',
    targetConv?: Conversation
  ) => {
    const conv = targetConv || activeConversation;
    if (!conv) return;

    if (activeUser.id === 'guest' || !currentUser) {
      requireAuthToChat(
        'Ili kupiga simu ya WebRTC ya moja kwa moja, tafadhali jisajili au ingia kwanza.'
      );
      return;
    }

    const rawParticipants = Array.isArray(conv.participants) ? conv.participants : [];
    const convParticipants = rawParticipants.filter(
      (p): p is string => typeof p === 'string' && Boolean(p && p.trim())
    );
    const activeEmail =
      activeUser.email && typeof activeUser.email === 'string'
        ? activeUser.email.toLowerCase()
        : '';

    let otherParticipantId =
      convParticipants.find(
        (p) =>
          p !== activeUser.id &&
          !matchesUser(activeUser.id, p) &&
          (!activeEmail || p.toLowerCase() !== activeEmail)
      ) || '';

    let otherDetails: any = null;
    if (conv.participantDetails && typeof conv.participantDetails === 'object') {
      if (otherParticipantId && conv.participantDetails[otherParticipantId]) {
        otherDetails = conv.participantDetails[otherParticipantId];
      } else {
        const found = Object.entries(conv.participantDetails).find(([pId, details]) => {
          const d = details as any;
          if (!pId || typeof pId !== 'string' || pId === activeUser.id || matchesUser(activeUser.id, pId)) return false;
          if (activeEmail && pId.toLowerCase() === activeEmail) return false;
          if (d?.id && (d.id === activeUser.id || matchesUser(activeUser.id, d.id))) return false;
          if (d?.email && typeof d.email === 'string' && activeEmail && d.email.toLowerCase() === activeEmail) return false;
          return true;
        });
        if (found) {
          if (!otherParticipantId) otherParticipantId = found[0];
          otherDetails = found[1];
        }
      }
    }

    if (!otherParticipantId && typeof conv.id === 'string' && conv.id.startsWith('conv_')) {
      const parts = conv.id.replace('conv_', '').split('_');
      const p = parts.find(
        (part) =>
          part &&
          typeof part === 'string' &&
          part !== activeUser.id &&
          !matchesUser(activeUser.id, part) &&
          (!activeEmail || part.toLowerCase() !== activeEmail)
      );
      if (p) otherParticipantId = p;
    }

    const otherLower = typeof otherParticipantId === 'string' ? otherParticipantId.toLowerCase() : '';

    const dirUser = otherParticipantId
      ? userDirectoryService.getAllUsers().find(
          (u: UserProfile) =>
            u.id === otherParticipantId ||
            matchesUser(otherParticipantId, u.id) ||
            (u.email &&
              typeof u.email === 'string' &&
              (u.email.toLowerCase() === otherLower || matchesUser(otherParticipantId, u.email)))
        )
      : null;

    const rName =
      (conv.isGroup
        ? conv.groupName
        : otherDetails?.displayName ||
          dirUser?.displayName ||
          (otherLower.includes('amytzee') ? 'Amytzee (Admin)' : null) ||
          (matchesUser(otherParticipantId, 'user_fresh_kk') ? 'Fresh kk' : null)) ||
      (conv.groupName ? conv.groupName : 'Mwanachama wa Zenia');

    const rAvatar =
      (conv.isGroup
        ? conv.groupAvatar
        : otherDetails?.photoURL || dirUser?.photoURL) || undefined;

    // Do NOT silently send/accept friend requests when starting a call.

    const newCallId = `call_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

    setActiveCallSession({
      type,
      callId: newCallId,
      remoteUserId: otherParticipantId,
      remoteName: rName,
      remoteAvatar: rAvatar,
      subtitle: conv.isGroup
        ? 'Kikundi cha Zenia • Simu ya Pamoja'
        : 'Zenia Call • WebRTC P2P Encrypted',
      isIncoming: false,
    });
  };

  // Single admin security guard: Only the designated admin (amytzee@gmail.com) can open admin panel
  const handleOpenAdmin = () => {
    if (isUserAdmin(currentUser)) {
      setIsAdminOpen(true);
    }
  };

  // Notifications state with localStorage persistence
  const [notifications, setNotifications] = useState<NotificationItem[]>(() => {
    try {
      const saved = localStorage.getItem(`zenia_notifications_${currentUser?.id || 'guest'}`);
      if (saved) return JSON.parse(saved);
    } catch {}
    return isDemoModeActive() ? INITIAL_NOTIFICATIONS : [];
  });

  useEffect(() => {
    const key = `zenia_notifications_${currentUser?.id || 'guest'}`;
    try {
      const saved = localStorage.getItem(key);
      if (saved) {
        setNotifications(JSON.parse(saved));
        return;
      }
    } catch {}
    setNotifications(isDemoModeActive() ? INITIAL_NOTIFICATIONS : []);
  }, [currentUser?.id]);

  useEffect(() => {
    try {
      localStorage.setItem(
        `zenia_notifications_${currentUser?.id || 'guest'}`,
        JSON.stringify(notifications)
      );
    } catch {}
  }, [notifications, currentUser?.id]);

  const seenNotificationIdsRef = useRef<Set<string>>(new Set());
  const isInitialNotifSnapshotRef = useRef<boolean>(true);

  // Keep friendshipService aware of the real authenticated user identity (UID + email + username)
  useEffect(() => {
    friendshipService.setCurrentUser(currentUser);
    isInitialNotifSnapshotRef.current = true;
    seenNotificationIdsRef.current = new Set();
  }, [currentUser?.id, currentUser?.email, currentUser?.username]);

  // Persist notification updates (deletions & read status) to Cloud Firestore so deleted items never return
  const handleUpdateNotifications = (updated: NotificationItem[]) => {
    const prevList = notifications;
    setNotifications(updated);

    const updatedIds = new Set(updated.map((n) => n.id));
    const removed = prevList.filter((n) => !updatedIds.has(n.id));
    removed.forEach((n) => {
      if (n.id) {
        deleteDoc(doc(db, 'notifications', n.id)).catch(() => {});
      }
    });

    const prevMap = new Map(prevList.map((n) => [n.id, n]));
    updated.forEach((n) => {
      const prev = prevMap.get(n.id);
      if (prev && !prev.read && n.read) {
        setDoc(doc(db, 'notifications', n.id), { read: true }, { merge: true }).catch(() => {});
      }
    });
  };

  // Real-time Firestore notification stream for instant cross-device alerts (strictly scoped & deduplicated)
  useEffect(() => {
    const targetId = currentUser?.id || activeUser.id;
    const targetEmail = (currentUser?.email || '').trim().toLowerCase();
    const targetUsername = (currentUser?.username || '').trim().toLowerCase();
    if (!targetId || targetId === 'guest') return;

    try {
      const notifsCol = query(collection(db, 'notifications'), limit(150));
      const unsub = onSnapshot(
        notifsCol,
        (snapshot) => {
          const remoteNotifs: NotificationItem[] = [];
          snapshot.forEach((snap) => {
            const raw = snap.data() as NotificationItem & {
              recipientEmail?: string;
              senderId?: string;
              senderEmail?: string;
            };
            const dataUserId = (raw.userId || '').trim();
            const dataRecipientEmail = (raw.recipientEmail || '').trim().toLowerCase();
            const dataSenderId = (raw.senderId || raw.data?.senderId || '').trim();
            const dataSenderEmail = (raw.senderEmail || raw.data?.senderEmail || '').trim().toLowerCase();

            // 1. Check strict recipient match (exact UID, exact email, or legacy canonical alias)
            const matchesRecipient =
              dataUserId === targetId ||
              (targetEmail && dataRecipientEmail === targetEmail) ||
              (targetEmail && dataUserId.toLowerCase() === targetEmail) ||
              (targetEmail === 'amytzee@gmail.com' &&
                (dataUserId === ADMIN_CANONICAL_ID || dataUserId === 'current_user_id' || dataUserId === 'amytzee')) ||
              (targetEmail === 'savegamour@gmail.com' &&
                (dataUserId === SAVEGAMOUR_CANONICAL_ID ||
                  dataUserId.includes('FCXkMkn1mo') ||
                  dataUserId.toLowerCase() === 'savegamour'));

            if (!matchesRecipient) return;

            // 2. Never show a friend-request notification to the person who sent it
            const titleLower = (raw.title || '').toLowerCase();
            const msgLower = (raw.message || '').toLowerCase();
            const isFriendReq = titleLower.includes('ombi jipya la urafiki') || raw.data?.kind === 'friend_request';
            if (isFriendReq) {
              if (dataSenderId && dataSenderId === targetId) return;
              if (targetEmail && dataSenderEmail && dataSenderEmail === targetEmail) return;
              if (targetUsername && msgLower.includes(`(@${targetUsername})`)) return;
            }

            remoteNotifs.push({
              ...raw,
              id: snap.id,
            });
          });

          // 3. Deduplicate repeated friend-request / accepted alerts so legacy duplicate docs only show once (newest)
          const sorted = remoteNotifs.sort(
            (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          );
          const deduped: NotificationItem[] = [];
          const seenFriendKeys = new Set<string>();
          for (const n of sorted) {
            const titleLower = (n.title || '').toLowerCase();
            if (n.type === 'follow' || titleLower.includes('ombi')) {
              const key = `${titleLower.replace(/[^a-z0-9]/g, '')}__${(n.message || '').toLowerCase().trim()}`;
              if (seenFriendKeys.has(key)) continue;
              seenFriendKeys.add(key);
            }
            deduped.push(n);
          }

          // Reconcile directly with Firestore snapshot so deleted items stay gone
          setNotifications(deduped);

          // Detect brand-new unread items safely outside state updater
          const brandNewUnread = deduped.filter(
            (rn) => !rn.read && !seenNotificationIdsRef.current.has(rn.id)
          );
          deduped.forEach((rn) => seenNotificationIdsRef.current.add(rn.id));

          if (brandNewUnread.length > 0 && !isInitialNotifSnapshotRef.current) {
            const newest = brandNewUnread[0];
            setTimeout(() => {
              pushNotificationService.sendNotification({
                title: newest.title || 'Taarifa Mpya ya Zenia',
                body: newest.message || '',
                image: newest.avatar,
                tag: `zenia-${newest.type || 'general'}`,
                data: {
                  ...(newest.data || {}),
                  sender: newest.title,
                  conversationId: newest.data?.conversationId,
                  senderId: newest.data?.senderId,
                },
                actions: [
                  { action: 'view', title: 'Angalia' },
                  { action: 'reply', title: 'Jibu' },
                ],
              });
            }, 100);
          }
          isInitialNotifSnapshotRef.current = false;
        },
        (err) => {
          console.warn('Real-time notifications notice:', err);
        }
      );
      return () => unsub();
    } catch (e) {
      console.warn('Failed to listen to Firestore notifications:', e);
    }
  }, [currentUser?.id, currentUser?.email, currentUser?.username, activeUser.id]);

  const handleSignOut = async () => {
    try {
      if (currentUser?.id) {
        presenceService.stopHeartbeat(currentUser.id);
      }
      await signOut(auth);
    } catch (e) {
      console.warn('Signout warning:', e);
    }
    localStorage.removeItem('zenia_active_user');
    try {
      sessionStorage.removeItem('zenia_onboarding_guest_dismissed');
    } catch {}
    setCurrentUser(null);
    setConversations(isDemoModeActive() ? INITIAL_CONVERSATIONS : []);
    setActiveConversation(null);
    setShowOnboarding(true);
  };

  const handleSelectUserToChat = (targetUser: {
    id: string;
    displayName: string;
    username: string;
    photoURL?: string;
    email?: string;
  }) => {
    if (!currentUser) {
      requireAuthToChat(`Ili uweze kuanza kuchati na ${targetUser.displayName}, tafadhali jisajili kama huna akaunti au ingia.`);
      return;
    }
    const convId = buildCanonicalConversationId(currentUser.id, targetUser.id);
    const existing = conversations.find(
      (c) =>
        c.id === convId ||
        (!c.isGroup &&
          Array.isArray(c.participants) &&
          c.participants.some((p) => matchesUser(currentUser.id, p)) &&
          c.participants.some((p) => matchesUser(targetUser.id, p)))
    );
    if (existing) {
      setActiveConversation(existing);
      setActiveTab('chats');
      return;
    }
    const targetEmail = targetUser.email || (matchesUser(targetUser.id, ADMIN_CANONICAL_ID) ? 'amytzee@gmail.com' : undefined);
    const newConv: Conversation = {
      id: convId,
      participants: [currentUser.id, targetUser.id],
      participantDetails: {
        [targetUser.id]: {
          id: targetUser.id,
          displayName: targetUser.displayName,
          username: targetUser.username,
          photoURL: targetUser.photoURL,
          email: targetEmail,
          isOnline: isUserOnline(targetUser, currentUser.id),
        },
        [currentUser.id]: {
          id: currentUser.id,
          displayName: currentUser.displayName,
          username: currentUser.username,
          photoURL: currentUser.photoURL,
          email: currentUser.email,
          isOnline: true,
        },
      },
      isGroup: false,
      lastMessage: 'Mazungumzo ya moja kwa moja yameanzishwa 💬',
      updatedAt: 'Sasa hivi',
      unreadCount: 0,
    };
    setConversations((prev) => [newConv, ...prev.filter((c) => c.id !== newConv.id)]);
    ChatSyncService.saveConversation(newConv);
    setActiveConversation(newConv);
    setActiveTab('chats');
  };

  // Firebase Auth sync
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        try {
          const isSavegamour =
            user.uid === SAVEGAMOUR_CANONICAL_ID ||
            user.uid.includes('FCXkMkn1mo') ||
            user.email?.toLowerCase() === 'savegamour@gmail.com';
          const isAdmin =
            user.uid === ADMIN_CANONICAL_ID ||
            user.email?.toLowerCase() === 'amytzee@gmail.com';

          const userDoc = await getDoc(doc(db, 'users', user.uid));
          let resolvedProfile: UserProfile;

          if (userDoc.exists()) {
            const data = userDoc.data() as UserProfile;
            const existingDisplayName = data.displayName?.trim();
            const existingUsername = data.username?.trim();

            const displayName = isAdmin
              ? 'Amytzee (Admin)'
              : isSavegamour
              ? (existingDisplayName && existingDisplayName !== 'Mtumiaji wa Zenia' && !existingDisplayName.startsWith('___') ? existingDisplayName : 'Savegamour')
              : existingDisplayName && existingDisplayName !== 'Mtumiaji wa Zenia'
              ? existingDisplayName
              : user.displayName || 'Mwanachama wa Zenia';

            const username = isAdmin
              ? 'amytzee'
              : isSavegamour
              ? 'savegamour'
              : existingUsername && existingUsername !== 'user' && !existingUsername.startsWith('___')
              ? existingUsername
              : (user.displayName || user.email?.split('@')[0] || 'user').toLowerCase().replace(/[^a-z0-9_]/g, '_');

            resolvedProfile = {
              ...data,
              id: user.uid,
              email: isSavegamour ? 'savegamour@gmail.com' : isAdmin ? 'amytzee@gmail.com' : (user.email || data.email || 'user@zenia.app'),
              displayName,
              username,
              role: isAdmin ? 'superadmin' : 'user',
              verified: isAdmin ? true : Boolean(data.verified),
              isOnline: true,
              lastActiveAt: Date.now(),
              lastSeen: 'Sasa hivi',
            };
          } else {
            resolvedProfile = {
              id: user.uid,
              email: isSavegamour ? 'savegamour@gmail.com' : isAdmin ? 'amytzee@gmail.com' : (user.email || 'user@zenia.app'),
              displayName: isAdmin
                ? 'Amytzee (Admin)'
                : isSavegamour
                ? 'Savegamour'
                : user.displayName || 'Mwanachama wa Zenia',
              username: isAdmin
                ? 'amytzee'
                : isSavegamour
                ? 'savegamour'
                : (user.displayName || user.email?.split('@')[0] || 'user').toLowerCase().replace(/[^a-z0-9_]/g, '_'),
              photoURL: user.photoURL || undefined,
              accountType: isAdmin ? 'creator' : 'personal',
              verified: isAdmin ? true : false,
              followersCount: 0,
              followingCount: 0,
              postsCount: 0,
              isOnline: true,
              lastActiveAt: Date.now(),
              lastSeen: 'Sasa hivi',
              walletBalance: isAdmin ? 500000 : 0,
              role: isAdmin ? 'superadmin' : 'user',
            };
          }

          // Persist to Firestore & Local Storage
          await setDoc(doc(db, 'users', user.uid), resolvedProfile, { merge: true });
          setCurrentUser(resolvedProfile);
          localStorage.setItem('zenia_active_user', JSON.stringify(resolvedProfile));
        } catch (e) {
          console.warn('User profile sync notice:', e);
        }
      } else {
        // If not authenticated in Firebase and no manual session, reset to null
        const manualSession = localStorage.getItem('zenia_active_user');
        if (manualSession) {
          try {
            const parsed = JSON.parse(manualSession);
            if (parsed && parsed.id && parsed.id !== 'guest') {
              setCurrentUser(parsed);
              return;
            }
          } catch {}
        }
        setCurrentUser(null);
        setShowOnboarding(true);
      }
    });

    return () => unsubscribe();
  }, []);

  const handleSelectCreateOption = (
    type: StatusType | 'ai' | 'product_listing' | 'event_create' | 'job_create'
  ) => {
    if (!currentUser && type !== 'ai') {
      setIsAuthOpen(true);
      return;
    }
    if (type === 'ai') {
      setIsAIOpen(true);
    } else if (type === 'product_listing') {
      setActiveTab('shop');
    } else if (type === 'event_create') {
      setActiveTab('events');
    } else if (type === 'job_create') {
      setActiveTab('jobs');
    } else if (type === 'ride') {
      setActiveTab('transport');
    } else {
      setCreateStatusType(type as StatusType);
    }
  };

  const handleStartChatWithSeller = (sellerId: string, sellerName: string) => {
    if (!currentUser) {
      setIsAuthOpen(true);
      return;
    }
    const convId = `conv_${sellerId}_${currentUser.id}`;
    const existing = conversations.find((c) => c.id === convId);
    if (existing) {
      setActiveConversation(existing);
      setActiveTab('chats');
      return;
    }
    const sellerConv: Conversation = {
      id: convId,
      participants: [currentUser.id, sellerId],
      participantDetails: {
        [sellerId]: {
          displayName: sellerName,
          photoURL: '/src/assets/images/wireless_earbuds_1790280984496.jpg',
          username: sellerName.toLowerCase().replace(/\s+/g, '_'),
          isOnline: true,
        },
        [currentUser.id]: {
          displayName: currentUser.displayName,
          photoURL: currentUser.photoURL,
          username: currentUser.username,
          isOnline: true,
        },
      },
      isGroup: false,
      lastMessage: 'Habari! Bidhaa hii bado ipo? 🛍️',
      updatedAt: 'Sasa hivi',
    };
    setConversations((prev) => [sellerConv, ...prev.filter((c) => c.id !== sellerConv.id)]);
    setActiveConversation(sellerConv);
    setActiveTab('chats');
  };

  const handleStartChatWithBusiness = (
    businessId: string,
    businessName: string,
    initialMessage?: string,
    avatar?: string
  ) => {
    if (!currentUser) {
      setIsAuthOpen(true);
      return;
    }
    const convId = `conv_${businessId}_${currentUser.id}`;
    const existing = conversations.find((c) => c.id === convId);
    if (existing) {
      setActiveConversation(existing);
      setActiveTab('chats');
      return;
    }
    const businessConv: Conversation = {
      id: convId,
      participants: [currentUser.id, businessId],
      participantDetails: {
        [businessId]: {
          displayName: businessName,
          photoURL:
            avatar ||
            'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=500&auto=format&fit=crop&q=80',
          username: businessName.toLowerCase().replace(/[^a-z0-9]/g, '_'),
          isOnline: true,
        },
        [currentUser.id]: {
          displayName: currentUser.displayName,
          photoURL: currentUser.photoURL,
          username: currentUser.username,
          isOnline: true,
        },
      },
      isGroup: false,
      lastMessage: initialMessage || 'Habari! Nahitaji huduma / maelezo zaidi.',
      updatedAt: 'Sasa hivi',
    };
    setConversations((prev) => [businessConv, ...prev.filter((c) => c.id !== businessConv.id)]);
    setActiveConversation(businessConv);
    setActiveTab('chats');
  };

  // Strict Auth Gate: If user has not logged in or registered, block all internal app pages
  if (!currentUser) {
    return (
      <div className="h-[100dvh] w-full bg-[#040710] text-slate-100 flex flex-col font-sans selection:bg-cyan-500 selection:text-white overflow-hidden">
        <MobileOnboardingView
          isOpen={true}
          currentUser={null}
          onComplete={handleCompleteOnboarding}
        />

        <AuthModal
          isOpen={isAuthOpen}
          onClose={() => {
            setIsAuthOpen(false);
            setAuthPromptReason(null);
          }}
          currentUser={null}
          initialMode={authInitialMode}
          promptReason={authPromptReason}
          onUserUpdate={(updated) => {
            setCurrentUser(updated);
            if (updated) {
              localStorage.setItem('zenia_active_user', JSON.stringify(updated));
              try {
                localStorage.setItem('zenia_onboarding_completed', 'true');
              } catch {}
              setShowOnboarding(false);
              setIsAuthOpen(false);
            } else {
              localStorage.removeItem('zenia_active_user');
            }
          }}
        />

        {appToast && (
          <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[100] max-w-md w-[92%] sm:w-auto px-4 py-2.5 rounded-xl bg-[#0F1420] text-white border border-white/10 shadow-2xl flex items-center gap-3">
            <span className="text-xs sm:text-sm font-medium text-slate-100 flex-1">{appToast}</span>
            <button
              type="button"
              onClick={() => setAppToast(null)}
              className="text-slate-400 hover:text-white p-1 text-xs font-semibold"
              aria-label="Funga ujumbe"
            >
              ✕
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="h-full w-full bg-[#080B12] text-slate-100 flex flex-col font-sans selection:bg-cyan-500 selection:text-slate-950 overflow-hidden">
      {/* Top Application Header (Hidden inside active chat room on mobile, always visible on desktop) */}
      <div className={activeConversation ? 'hidden md:block shrink-0' : 'block shrink-0'}>
        <Header
          currentUser={currentUser}
          activeTab={activeTab}
          onSelectTab={(tab) => {
            setActiveConversation(null);
            setActiveTab(tab);
          }}
          onOpenNotifications={() => setIsNotificationsOpen(true)}
          onOpenAI={() => setIsAIOpen(true)}
          onOpenAuth={() => setIsAuthOpen(true)}
          onOpenAdmin={handleOpenAdmin}
          unreadNotificationsCount={notifications.filter((n) => !n.read).length}
          onOpenOnboarding={() => setShowOnboarding(true)}
        />
      </div>

      {/* Global Real-Time Broadcast Announcement Banner */}
      <BroadcastBanner onNavigate={(tab) => setActiveTab(tab)} />

      {/* Main View Area */}
      <main className="flex-1 min-h-0 flex items-stretch justify-center overflow-hidden">
        <div className="w-full h-full flex flex-col overflow-hidden bg-[#080B12]">
          {/* Active View Container */}
          <div className="relative flex-1 flex flex-col min-h-0 h-full overflow-hidden">
            {/* View: Chats (Responsive dual-pane on desktop, single-pane on mobile) */}
            {activeTab === 'chats' && (
              <div className="w-full h-full flex flex-1 min-h-0 overflow-hidden">
                  {/* Left Pane: Chat List */}
                  <div
                    className={`${
                      activeConversation ? 'hidden md:flex' : 'flex'
                    } w-full md:w-80 lg:w-[360px] shrink-0 md:border-r md:border-white/[0.07] flex-col h-full min-h-0 bg-[#080B12] overflow-hidden`}
                  >
                    <ChatList
                      currentUser={currentUser}
                      conversations={conversations}
                      onSetConversations={setConversations}
                      activeConversationId={activeConversation?.id}
                      onSelectConversation={(conv) => setActiveConversation(conv)}
                      onStartNewChat={() => {
                        if (!currentUser) {
                          requireAuthToChat('Ili kuanzisha mazungumzo mapya, tafadhali jisajili au ingia kwanza.');
                          return;
                        }
                        setIsNewChatModalOpen(true);
                      }}
                      onStartNewChatWithUser={handleSelectUserToChat}
                      onOpenProfile={() => setActiveTab('profile')}
                      onOpenCreateStatus={() => setIsCreateMenuOpen(true)}
                      customStatuses={customStatuses}
                      onStartChatWithBusiness={handleStartChatWithBusiness}
                      onSignOut={handleSignOut}
                      onLockApp={() => setIsAppLocked(true)}
                      onOpenAuth={(mode, reason) => requireAuthToChat(reason, mode)}
                      onUpdateConversation={(updated) => {
                        setConversations((prev) =>
                          prev.map((c) => (c.id === updated.id ? updated : c))
                        );
                        if (activeConversation?.id === updated.id) {
                          setActiveConversation(updated);
                        }
                      }}
                      onDeleteConversation={(deletedId) => {
                        setConversations((prev) => prev.filter((c) => c.id !== deletedId));
                        if (activeConversation?.id === deletedId) {
                          setActiveConversation(null);
                        }
                      }}
                      onDeleteAllConversations={() => {
                        setConversations([]);
                        setActiveConversation(null);
                        if (currentUser) {
                          try {
                            localStorage.removeItem(`zenia_user_conversations_${currentUser.id}`);
                          } catch (_) {}
                        }
                      }}
                      onStartCall={(type, conv) => handleStartCallFromConversation(type, conv)}
                      onSimulateIncomingCall={() => {
                        webrtcService.triggerSimulatedIncomingCall(activeUser.id, 'Fresh kk', 'video');
                      }}
                      onOpenOnboarding={() => setShowOnboarding(true)}
                    />
                  </div>

                  {/* Right Pane: Active Conversation or Desktop Empty State */}
                  <div
                    className={`${
                      !activeConversation ? 'hidden md:flex' : 'flex'
                    } flex-1 flex-col h-full min-h-0 bg-[#0B0F19] overflow-hidden`}
                  >
                      {activeConversation ? (
                        activeConversation.isGroup ? (
                          <GroupChatRoom
                            conversation={activeConversation}
                            currentUser={currentUser || activeUser}
                            onBack={() => setActiveConversation(null)}
                            onStartCall={handleStartCallFromConversation}
                            onOpenAuth={(mode, reason) => requireAuthToChat(reason, mode)}
                            onUpdateConversation={(updated) => {
                              setConversations((prev) =>
                                prev.map((c) => (c.id === updated.id ? updated : c))
                              );
                              if (activeConversation?.id === updated.id) {
                                setActiveConversation(updated);
                              }
                            }}
                            onDeleteConversation={(deletedId) => {
                              setConversations((prev) => prev.filter((c) => c.id !== deletedId));
                              if (activeConversation?.id === deletedId) {
                                setActiveConversation(null);
                              }
                            }}
                          />
                        ) : (
                          <ChatRoom
                            conversation={activeConversation}
                            currentUser={currentUser || activeUser}
                            onBack={() => setActiveConversation(null)}
                            onStartCall={handleStartCallFromConversation}
                            onOpenAuth={(mode, reason) => requireAuthToChat(reason, mode)}
                            onUpdateConversation={(updated) => {
                              setConversations((prev) =>
                                prev.map((c) => (c.id === updated.id ? updated : c))
                              );
                              if (activeConversation?.id === updated.id) {
                                setActiveConversation(updated);
                              }
                            }}
                            onDeleteConversation={(deletedId) => {
                              setConversations((prev) => prev.filter((c) => c.id !== deletedId));
                              if (activeConversation?.id === deletedId) {
                                setActiveConversation(null);
                              }
                            }}
                          />
                        )
                      ) : (
                      /* Desktop Chat Empty State */
                      <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-[#0B0F19]">
                        <div className="w-16 h-16 rounded-2xl bg-[#0F1420] border border-white/[0.08] flex items-center justify-center mb-5">
                          <MessageSquare className="w-7 h-7 text-cyan-400" />
                        </div>
                        <h3 className="text-lg font-bold text-white tracking-tight mb-1.5">
                          Mazungumzo ya Zenia
                        </h3>
                        <p className="text-sm text-slate-400 max-w-sm leading-relaxed mb-6">
                          Chagua mazungumzo upande wa kushoto au anza ujumbe mpya na rafiki, kikundi, au muuzaji.
                        </p>
                        <div className="flex items-center justify-center gap-3">
                          <button
                            type="button"
                            onClick={() => {
                              if (!currentUser) {
                                requireAuthToChat('Ili kuanzisha mazungumzo mapya, tafadhali jisajili au ingia kwanza.');
                                return;
                              }
                              setIsNewChatModalOpen(true);
                            }}
                            className="px-5 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-sm transition-colors flex items-center gap-2 whitespace-nowrap"
                          >
                            <Plus className="w-4 h-4 stroke-[2.5]" />
                            <span>Ujumbe Mpya</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setIsAIOpen(true)}
                            className="px-4 py-2.5 rounded-xl bg-[#151B2B] hover:bg-white/[0.08] border border-white/[0.08] text-slate-200 font-medium text-sm transition-colors flex items-center gap-2 whitespace-nowrap"
                          >
                            <Sparkles className="w-4 h-4 text-cyan-400" />
                            <span>Uliza AI</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
              </div>
            )}


            {/* View: Shop / Marketplace */}
            {activeTab === 'shop' && (
              <ShopMarketplace
                currentUser={currentUser}
                onStartChatWithSeller={handleStartChatWithSeller}
                onOpenCreateProduct={() => setIsCreateMenuOpen(true)}
                onStartCallWithSeller={(name, avatar, type, subtitle) =>
                  setActiveCallSession({
                    type: type || 'voice',
                    remoteName: name,
                    remoteAvatar: avatar,
                    subtitle: subtitle || 'Muuzaji wa Sokoni • Zenia Call',
                  })
                }
              />
            )}

            {/* View: Profile */}
            {activeTab === 'profile' && (
              <ProfileView
                currentUser={currentUser}
                onOpenEditProfile={() => {
                  if (currentUser) {
                    setIsEditProfileOpen(true);
                  } else {
                    setIsAuthOpen(true);
                  }
                }}
                onOpenAdmin={handleOpenAdmin}
                onSelectService={(tab) => setActiveTab(tab)}
                onOpenAuth={() => setIsAuthOpen(true)}
                onSignOut={handleSignOut}
                onLoginSuccess={(user) => {
                  setCurrentUser(user);
                  localStorage.setItem('zenia_active_user', JSON.stringify(user));
                }}
                onOpenCreateStatus={() => {
                  if (!currentUser) {
                    setIsAuthOpen(true);
                  } else {
                    setIsCreateMenuOpen(true);
                  }
                }}
                onOpenOnboarding={() => setShowOnboarding(true)}
              />
            )}

            {/* View: Discover */}
            {activeTab === 'discover' && (
              <DiscoverView
                currentUser={currentUser}
                initialPeopleFilter={discoverPeopleFilter}
                onSelectCategory={(cat) => {
                  if (cat === 'products') setActiveTab('shop');
                  else if (cat === 'communities') setActiveTab('community');
                  else if (cat === 'creators') setActiveTab('profile');
                  else setActiveTab('shop');
                }}
                onSelectTrendingItem={(id, type) => {
                  if (type === 'community') setActiveTab('community');
                  else if (type === 'jobs') setActiveTab('jobs');
                  else if (type === 'business') setActiveTab('shop');
                  else setActiveTab('chats');
                }}
                onStartChatWithUser={handleSelectUserToChat}
                onStartCallWithUser={(type, u) => {
                  if (!currentUser) {
                    requireAuthToChat('Ili kupiga simu ya WebRTC, tafadhali jisajili au ingia kwanza.');
                    return;
                  }
                  if (!friendshipService.areFriends(activeUser.id, u.id)) {
                    setAppToast(`Huwezi kumpigia simu ${u.displayName}. Mnapaswa kuwa marafiki kwanza! Tuma ombi la urafiki.`);
                    return;
                  }
                  handleStartCallFromConversation(type, {
                    id: `conv_${[activeUser.id, u.id].sort().join('_')}`,
                    participants: [activeUser.id, u.id],
                    participantDetails: {
                      [u.id]: {
                        displayName: u.displayName,
                        photoURL: u.photoURL,
                        username: u.username,
                        isOnline: true,
                      },
                    },
                    isGroup: false,
                    lastMessage: '',
                    updatedAt: 'Sasa hivi',
                  });
                }}
              />
            )}

            {/* Specialized Subviews (Directly accessible via top header or discover) */}
            {activeTab === 'events' && <EventsView onBack={() => setActiveTab('discover')} />}

            {activeTab === 'jobs' && <JobsView currentUser={activeUser} />}

            {activeTab === 'transport' && (
              <RideRequestView
                onBack={() => setActiveTab('chats')}
                onStartCall={(name, avatar, type, subtitle) =>
                  setActiveCallSession({
                    type,
                    remoteName: name,
                    remoteAvatar: avatar,
                    subtitle: subtitle || 'Dereva wa Zenia Mobility',
                  })
                }
              />
            )}

            {activeTab === 'wallet' && <WalletView onBack={() => setActiveTab('chats')} />}

            {activeTab === 'community' && (
              <CommunityView currentUser={activeUser} onBack={() => setActiveTab('chats')} />
            )}
          </div>

          {/* Bottom Navigation (Mobile only) */}
          {!activeConversation && (
            <div className="md:hidden shrink-0">
              <BottomNav
                activeTab={activeTab}
                onSelectTab={(tab) => {
                  setActiveConversation(null);
                  setActiveTab(tab);
                }}
                onOpenCreateMenu={() => setIsCreateMenuOpen(true)}
                hasUnreadChats={!!currentUser && conversations.some((c) => (c.unreadCount || 0) > 0)}
              />
            </div>
          )}
        </div>
      </main>

      {/* Modals & Overlays */}
      <NotificationHeadsUpBanner
        onNavigate={(route, payload) => {
          setActiveTab(route);
          if (route === 'chats' && payload?.data) {
            const current = currentUserRef.current || activeUser;
            const convs = conversationsRef.current;
            const convId =
              payload.data.conversationId ||
              (payload.data.senderId && current ? buildCanonicalConversationId(current.id, payload.data.senderId) : null);
            if (convId) {
              const found = convs.find(
                (c) => c.id === convId || (payload.data?.senderId && c.participants?.includes(payload.data.senderId))
              );
              if (found) {
                setActiveConversation(found);
              } else if (payload.data?.senderId && current) {
                const partnerId = String(payload.data.senderId);
                const newConv: Conversation = {
                  id: convId,
                  participants: [current.id, partnerId],
                  participantDetails: {
                    [partnerId]: {
                      id: partnerId,
                      displayName: payload.title || 'Mwanachama wa Zenia',
                      photoURL: payload.image || '',
                    },
                  },
                  lastMessage: payload.body || '',
                  updatedAt: 'Sasa hivi',
                  unreadCount: 0,
                  isGroup: false,
                };
                setActiveConversation(newConv);
              }
            }
          }
        }}
      />

      <CreateMenuModal
        isOpen={isCreateMenuOpen}
        onClose={() => setIsCreateMenuOpen(false)}
        onSelectOption={handleSelectCreateOption}
      />

      <CreateStatusModal
        isOpen={createStatusType !== null}
        onClose={() => setCreateStatusType(null)}
        statusType={createStatusType}
        currentUser={activeUser}
        onStatusCreated={async (newStatus) => {
          setCustomStatuses((prev) => {
            const updated = [newStatus, ...prev.filter((s) => s.id !== newStatus.id)];
            try {
              localStorage.setItem('zenia_custom_statuses', JSON.stringify(updated));
            } catch (_) {}
            return updated;
          });
          try {
            await setDoc(doc(db, 'statuses', newStatus.id), newStatus);
          } catch (_) {}
          setActiveTab('chats');
        }}
      />

      <AuthModal
        isOpen={isAuthOpen}
        onClose={() => {
          setIsAuthOpen(false);
          setAuthPromptReason(null);
        }}
        currentUser={currentUser}
        initialMode={authInitialMode}
        promptReason={authPromptReason}
        onUserUpdate={(updated) => {
          setCurrentUser(updated);
          if (updated) {
            localStorage.setItem('zenia_active_user', JSON.stringify(updated));
            try {
              localStorage.setItem('zenia_onboarding_completed', 'true');
              sessionStorage.setItem('zenia_onboarding_guest_dismissed', 'true');
            } catch {}
            setShowOnboarding(false);
          } else {
            localStorage.removeItem('zenia_active_user');
          }
        }}
      />

      {currentUser && (
        <EditProfileModal
          isOpen={isEditProfileOpen}
          onClose={() => setIsEditProfileOpen(false)}
          currentUser={currentUser}
          onUserUpdate={(updated) => {
            setCurrentUser(updated);
            localStorage.setItem('zenia_active_user', JSON.stringify(updated));
          }}
        />
      )}

      <AIAssistantModal isOpen={isAIOpen} onClose={() => setIsAIOpen(false)} />

      {/* Admin Dev Panel - Strictly single admin only */}
      {isUserAdmin(currentUser) && (
        <AdminDevPanel
          isOpen={isAdminOpen}
          onClose={() => setIsAdminOpen(false)}
          currentUser={currentUser || activeUser}
        />
      )}

      <StartNewChatModal
        isOpen={isNewChatModalOpen}
        onClose={() => setIsNewChatModalOpen(false)}
        currentUser={activeUser}
        onSelectUserToChat={handleSelectUserToChat}
      />

      {/* Notifications Drawer */}
      {isNotificationsOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/85 backdrop-blur-md animate-in fade-in">
          <div className="relative w-full max-w-lg bg-[#0A0D18] border-t sm:border border-white/10 rounded-t-[28px] sm:rounded-3xl overflow-hidden shadow-2xl max-h-[92vh] flex flex-col">
            <NotificationsView
              onBack={() => setIsNotificationsOpen(false)}
              notifications={notifications}
              onUpdateNotifications={handleUpdateNotifications}
              currentUser={activeUser}
              onNavigate={(type, notifItem) => {
                setIsNotificationsOpen(false);
                if (type === 'message') {
                  setActiveTab('chats');
                  const current = currentUser || activeUser;
                  if (notifItem?.data?.conversationId || notifItem?.data?.senderId) {
                    const convId =
                      notifItem.data.conversationId ||
                      (notifItem.data.senderId && current ? buildCanonicalConversationId(current.id, notifItem.data.senderId) : null);
                    if (convId) {
                      const found = conversations.find(
                        (c) => c.id === convId || (notifItem.data?.senderId && c.participants?.includes(notifItem.data.senderId))
                      );
                      if (found) {
                        setActiveConversation(found);
                      } else if (notifItem.data?.senderId && current) {
                        const partnerId = String(notifItem.data.senderId);
                        const newConv: Conversation = {
                          id: convId,
                          participants: [current.id, partnerId],
                          participantDetails: {
                            [partnerId]: {
                              id: partnerId,
                              displayName: notifItem.title || 'Mwanachama wa Zenia',
                              photoURL: notifItem.avatar || '',
                            },
                          },
                          lastMessage: notifItem.message || '',
                          updatedAt: 'Sasa hivi',
                          unreadCount: 0,
                          isGroup: false,
                        };
                        setActiveConversation(newConv);
                      }
                    }
                  }
                } else if (type === 'follow') {
                  const titleLower = (notifItem?.title || '').toLowerCase();
                  const isRequest =
                    notifItem?.data?.kind === 'friend_request' ||
                    titleLower.includes('ombi jipya la urafiki');
                  setDiscoverPeopleFilter(isRequest ? 'requests' : 'friends');
                  setActiveTab('discover');
                } else if (type === 'event') setActiveTab('events');
                else if (type === 'order') setActiveTab('shop');
                else if (type === 'job') setActiveTab('jobs');
                else setActiveTab('chats');
              }}
            />
          </div>
        </div>
      )}

      {/* Real-Time Incoming WebRTC Call Alert Notification */}
      {incomingCall && !activeCallSession && (
        <IncomingCallNotification
          call={incomingCall}
          onAccept={() => {
            const call = incomingCall;
            setIncomingCall(null);
            setIsCallMinimized(false);
            setActiveCallSession({
              type: call.callType,
              callId: call.id,
              remoteUserId: call.callerId,
              remoteName: call.callerName || 'Mwanachama wa Zenia',
              remoteAvatar: call.callerAvatar,
              subtitle: 'Zenia WebRTC • Simu Iliyopokelewa P2P',
              isIncoming: true,
              incomingCallData: call,
            });
          }}
          onDecline={() => {
            if (incomingCall) {
              webrtcService.rejectCall(incomingCall.id);
            }
            setIncomingCall(null);
          }}
          onReplyWithMessage={(msg) => {
            if (incomingCall) {
              webrtcService.rejectCall(incomingCall.id);
              const conv = conversations.find(
                (c) => !c.isGroup && c.participants.includes(incomingCall.callerId)
              );
              if (conv) {
                const autoMsg: ChatMessage = {
                  id: `reply_${Date.now()}`,
                  conversationId: conv.id,
                  senderId: activeUser.id,
                  senderName: activeUser.displayName || 'Mimi',
                  text: `📞 [Jibu la Simu]: ${msg}`,
                  messageType: 'text',
                  createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                };
                ChatSyncService.sendMessage(conv.id, autoMsg);
              }
            }
            setIncomingCall(null);
          }}
        />
      )}

      {/* Direct Voice & Video Call Modal (Full Screen) */}
      {activeCallSession && !isCallMinimized && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-4 bg-black/90 backdrop-blur-xl">
          <VideoCallScreen
            callType={activeCallSession.type}
            callId={activeCallSession.callId}
            remoteUserId={activeCallSession.remoteUserId}
            remoteUserName={activeCallSession.remoteName}
            remoteUserAvatar={activeCallSession.remoteAvatar}
            remoteUserSubtitle={activeCallSession.subtitle}
            isIncoming={activeCallSession.isIncoming}
            incomingCallData={activeCallSession.incomingCallData}
            currentUser={activeUser}
            onEndCall={() => {
              setActiveCallSession(null);
              setIsCallMinimized(false);
            }}
            onMinimizeCall={() => setIsCallMinimized(true)}
          />
        </div>
      )}

      {/* Minimized Floating Call Bubble (Tazama Mazungumzo Mode) */}
      {activeCallSession && isCallMinimized && (
        <FloatingCallBubble
          remoteName={activeCallSession.remoteName}
          remoteAvatar={activeCallSession.remoteAvatar}
          callType={activeCallSession.type}
          durationSeconds={minimizedCallSeconds}
          isMuted={minimizedCallMuted}
          onToggleMute={() => {
            const next = !minimizedCallMuted;
            setMinimizedCallMuted(next);
            webrtcService.toggleMute(next);
          }}
          onExpand={() => setIsCallMinimized(false)}
          onEndCall={() => {
            webrtcService.endCall();
            setActiveCallSession(null);
            setIsCallMinimized(false);
          }}
        />
      )}

      {/* Floating Zenia Beats & Podcasts Mini-Player */}
      <ZeniaMiniPlayer />

      {/* Full Screen WhatsApp App Lock Overlay */}
      {isAppLocked && (
        <AppLockScreen onUnlock={() => setIsAppLocked(false)} />
      )}

      {/* Mobile-First Onboarding Screen */}
      <MobileOnboardingView
        isOpen={showOnboarding}
        currentUser={currentUser}
        onComplete={handleCompleteOnboarding}
      />

      {/* Sleek App Toast Notification */}
      {appToast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[100] max-w-md w-[92%] sm:w-auto px-4 py-2.5 rounded-xl bg-[#0F1420] text-white border border-white/10 shadow-2xl flex items-center gap-3">
          <span className="text-xs sm:text-sm font-medium text-slate-100 flex-1">{appToast}</span>
          <button
            type="button"
            onClick={() => setAppToast(null)}
            className="text-slate-400 hover:text-white p-1 text-xs font-semibold"
            aria-label="Funga ujumbe"
          >
            ✕
          </button>
        </div>
      )}
    </div>
  );
}
