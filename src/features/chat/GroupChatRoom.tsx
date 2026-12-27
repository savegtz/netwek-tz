import React, { useState, useEffect, useRef } from 'react';
import {
  ArrowLeft,
  Search,
  MoreVertical,
  Image as ImageIcon,
  FileText,
  BarChart2,
  Calendar,
  Smile,
  Mic,
  Send,
  CheckCheck,
  Paperclip,
  Volume2,
  VolumeX,
  X,
  Copy,
  Trash2,
  CheckSquare,
  Square,
  Clock,
  Check,
  Pin,
  Star,
  CornerUpLeft,
  Sparkles,
  Lock,
  LogIn,
  UserPlus,
  Phone,
  Video,
  Camera,
} from 'lucide-react';
import { Conversation, ChatMessage, UserProfile } from '../../types';
import { INITIAL_MESSAGES_CONV2, INITIAL_CONVERSATIONS } from '../../services/seed/initialData';
import { AIService } from '../../services/ai/aiService';
import { SafeImage } from '../../components/SafeImage';
import { ChatRoomMoreMenu, CHAT_THEMES } from './components/ChatRoomMoreMenu';
import { MessageActionMenu } from './components/MessageActionMenu';
import { ContactInfoModal } from './components/ContactInfoModal';

interface GroupChatRoomProps {
  conversation: Conversation;
  currentUser: UserProfile;
  onBack: () => void;
  onStartCall: (type: 'video' | 'voice') => void;
  onUpdateConversation?: (conv: Conversation) => void;
  onDeleteConversation?: (convId: string) => void;
  onOpenAuth?: (preferMode?: 'signin' | 'signup', reason?: string) => void;
}

export const GroupChatRoom: React.FC<GroupChatRoomProps> = ({
  conversation,
  currentUser,
  onBack,
  onStartCall,
  onUpdateConversation,
  onDeleteConversation,
  onOpenAuth,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>(INITIAL_MESSAGES_CONV2);
  const [inputText, setInputText] = useState('');
  const [activeTab, setActiveTab] = useState<'all' | 'media' | 'files' | 'polls' | 'events'>('all');
  const [isSpeaking, setIsSpeaking] = useState(false);

  // 3-Dots More Menu State
  const [isMoreMenuOpen, setIsMoreMenuOpen] = useState(false);
  const [currentThemeId, setCurrentThemeId] = useState('obsidian-silk');
  const [disappearingTimer, setDisappearingTimer] = useState<string | null>(null);
  const [customLists, setCustomLists] = useState<string[]>(['Design', 'Company', 'VIP']);

  // In-chat Search State
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Group Info Modal State
  const [isGroupInfoOpen, setIsGroupInfoOpen] = useState(false);

  // Selection Mode State
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [selectedMsgIds, setSelectedMsgIds] = useState<string[]>([]);

  // Reply State
  const [replyingToMessage, setReplyingToMessage] = useState<ChatMessage | null>(null);

  // Pinned Message State
  const [pinnedMessage, setPinnedMessage] = useState<ChatMessage | null>(null);

  // Message Action Context Menu State (on long-press or right click)
  const [messageMenuState, setMessageMenuState] = useState<{
    isOpen: boolean;
    message: ChatMessage | null;
    position: { x: number; y: number };
  }>({
    isOpen: false,
    message: null,
    position: { x: 0, y: 0 },
  });

  // Ask Zenia AI Modal State
  const [aiModalMessage, setAiModalMessage] = useState<ChatMessage | null>(null);
  const [aiResponse, setAiResponse] = useState<string>('');
  const [isAILoading, setIsAILoading] = useState<boolean>(false);

  // Toast feedback state
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [confirmDeleteGroup, setConfirmDeleteGroup] = useState(false);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3200);
  };

  // Photo & Image Attachment States
  const [pendingImage, setPendingImage] = useState<{
    dataUrl: string;
    caption: string;
  } | null>(null);
  const [fullscreenImage, setFullscreenImage] = useState<string | null>(null);

  const handleImageFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setPendingImage({
            dataUrl: reader.result,
            caption: '',
          });
        }
      };
      reader.readAsDataURL(file);
    }
    e.target.value = '';
  };

  const handleSendPendingImage = () => {
    if (!pendingImage) return;
    const newMsg: ChatMessage = {
      id: `img_${Date.now()}`,
      conversationId: conversation.id,
      senderId: currentUser.id,
      senderName: currentUser.displayName || 'You',
      senderAvatar: currentUser.photoURL,
      text: pendingImage.caption.trim() || 'Picha',
      messageType: 'image',
      mediaUrl: pendingImage.dataUrl,
      createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    setMessages((prev) => [...prev, newMsg]);
    if (onUpdateConversation) {
      onUpdateConversation({
        ...conversation,
        lastMessage: '📷 Picha',
        updatedAt: 'Sasa hivi',
      });
    }
    setPendingImage(null);
    showToast('Picha imetumwa kikamilifu kwenye kikundi! 📸');
  };

  useEffect(() => {
    const foundPin = messages.find((m) => m.isPinned);
    setPinnedMessage(foundPin || null);
  }, [messages]);

  useEffect(() => {
    if (conversation.lastMessage === 'Messages cleared') {
      setMessages([]);
    }
  }, [conversation.lastMessage]);

  const activeTheme = CHAT_THEMES.find((t) => t.id === currentThemeId) || CHAT_THEMES[0];

  const handleSendMessage = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!inputText.trim()) return;

    const newMsg: ChatMessage = {
      id: `m_${Date.now()}`,
      conversationId: conversation.id,
      senderId: currentUser.id,
      senderName: 'You',
      text: inputText.trim(),
      messageType: 'text',
      createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      replyTo: replyingToMessage
        ? {
            id: replyingToMessage.id,
            text: replyingToMessage.text,
            senderName: replyingToMessage.senderName || 'Member',
          }
        : undefined,
    };

    setMessages((prev) => [...prev, newMsg]);
    setInputText('');
    setReplyingToMessage(null);

    if (onUpdateConversation) {
      onUpdateConversation({
        ...conversation,
        lastMessage: `${currentUser.displayName}: ${newMsg.text}`,
        updatedAt: 'Just now',
      });
    }
  };

  const handleReadMessages = () => {
    if (isSpeaking) {
      AIService.stopSpeaking();
      setIsSpeaking(false);
      return;
    }
    const fullTranscript = messages
      .map((m) => `${m.senderName || 'Member'} said: ${m.text}`)
      .join('. ');
    AIService.speakScreenText(
      fullTranscript,
      () => setIsSpeaking(true),
      () => setIsSpeaking(false)
    );
  };

  // Message Actions
  const handleReplyMessage = (msg: ChatMessage) => {
    setReplyingToMessage(msg);
  };

  const handleCopyMessage = (msg: ChatMessage) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(msg.text);
    }
    showToast('Ujumbe umenakiliwa');
  };

  const handleReactMessage = (msg: ChatMessage, emoji: string) => {
    setMessages((prev) =>
      prev.map((m) => {
        if (m.id !== msg.id) return m;
        const currentReactions = { ...(m.reactions || {}) };
        if (currentReactions[emoji]) {
          delete currentReactions[emoji];
        } else {
          currentReactions[emoji] = [currentUser.id];
        }
        return { ...m, reactions: currentReactions };
      })
    );
    showToast(`Umeongeza mwitikio ${emoji}`);
  };

  const handleForwardMessage = (msg: ChatMessage, targetConvIds: string[]) => {
    showToast(`Ujumbe umetumwa kwa mazungumzo ${targetConvIds.length}`);
  };

  const handlePinMessage = (msg: ChatMessage) => {
    const isNowPinned = !msg.isPinned;
    setMessages((prev) =>
      prev.map((m) => (m.id === msg.id ? { ...m, isPinned: isNowPinned } : { ...m, isPinned: false }))
    );
    showToast(isNowPinned ? 'Ujumbe umebandikwa juu' : 'Ujumbe umetolewa juu');
  };

  const handleStarMessage = (msg: ChatMessage) => {
    const isNowStarred = !msg.isStarred;
    setMessages((prev) =>
      prev.map((m) => (m.id === msg.id ? { ...m, isStarred: isNowStarred } : m))
    );
    showToast(isNowStarred ? 'Ujumbe umetiwa nyota' : 'Nyota imeondolewa');
  };

  const handleReportMessage = (msg: ChatMessage, reason: string) => {
    showToast(`Ujumbe umeripotiwa: ${reason}`);
  };

  const handleDeleteMessage = (msg: ChatMessage, mode: 'me' | 'everyone') => {
    if (mode === 'everyone') {
      setMessages((prev) =>
        prev.map((m) => (m.id === msg.id ? { ...m, text: '🚫 Ujumbe huu umefutwa' } : m))
      );
      showToast('Ujumbe umefutwa kwa wote');
    } else {
      setMessages((prev) => prev.filter((m) => m.id !== msg.id));
      showToast('Ujumbe umefutwa kwako');
    }
  };

  const handleOpenAskAI = async (msg: ChatMessage) => {
    setAiModalMessage(msg);
    setIsAILoading(true);
    setAiResponse('');
    try {
      const resp = await AIService.generateChatResponse([
        {
          role: 'user',
          content: `Huu ni ujumbe kutoka kwa kikundi cha kazi: "${msg.text}". Tafadhali fafanua kwa ufupi na unipe majibu 2 ya kitaalamu ninayoweza kutuma.`,
        },
      ]);
      setAiResponse(resp);
    } catch {
      setAiResponse('Ujumbe huu unahusu mradi na maendeleo ya kazi.\n\nPendekezo la jibu:\n1. "Nimeipokea na ninaipitia sasa hivi. Kazi nzuri sana!"\n2. "Muundo unaonekana mzuri kabisa! Nitatoa mrejesho muda mfupi ujao."');
    } finally {
      setIsAILoading(false);
    }
  };

  const handleRunAIQuery = async (prompt: string) => {
    setIsAILoading(true);
    try {
      const resp = await AIService.generateChatResponse([{ role: 'user', content: prompt }]);
      setAiResponse(resp);
    } catch {
      setAiResponse('Zenia AI inathibitisha kazi inaendelea vyema.');
    } finally {
      setIsAILoading(false);
    }
  };

  // Touch tracking for message bubbles
  const messagePressTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const handleMessageTouchStart = (msg: ChatMessage, e: React.TouchEvent) => {
    const touch = e.touches[0];
    const x = touch.clientX;
    const y = touch.clientY;

    messagePressTimeoutRef.current = setTimeout(() => {
      if (typeof window !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate?.(45);
      }
      setMessageMenuState({
        isOpen: true,
        message: msg,
        position: { x, y },
      });
    }, 450);
  };

  const handleMessageTouchEnd = () => {
    if (messagePressTimeoutRef.current) {
      clearTimeout(messagePressTimeoutRef.current);
      messagePressTimeoutRef.current = null;
    }
  };

  // Selection actions
  const toggleSelectMessage = (id: string) => {
    setSelectedMsgIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleCopySelected = () => {
    const textToCopy = messages
      .filter((m) => selectedMsgIds.includes(m.id))
      .map((m) => `${m.senderName || 'Member'}: ${m.text}`)
      .join('\n');
    if (navigator.clipboard) {
      navigator.clipboard.writeText(textToCopy);
    }
    showToast(`${selectedMsgIds.length} ujumbe umenakiliwa`);
    setIsSelectionMode(false);
    setSelectedMsgIds([]);
  };

  const handleDeleteSelected = () => {
    setMessages((prev) => prev.filter((m) => !selectedMsgIds.includes(m.id)));
    showToast(`${selectedMsgIds.length} ujumbe umefutwa`);
    setIsSelectionMode(false);
    setSelectedMsgIds([]);
  };

  const matchingMessageCount = searchQuery.trim()
    ? messages.filter((m) => m.text.toLowerCase().includes(searchQuery.toLowerCase())).length
    : 0;

  return (
    <div className="w-full flex flex-col bg-[#070A12] text-white flex-1 pb-4 select-none relative overflow-hidden">
      {/* Toast Feedback */}
      {toastMessage && (
        <div className="absolute top-16 left-4 right-4 z-50 bg-gradient-to-r from-cyan-950/95 to-[#101426]/95 border border-cyan-500/40 text-cyan-200 text-xs px-3.5 py-2.5 rounded-2xl shadow-2xl backdrop-blur-md flex items-center justify-between animate-in slide-in-from-top-2">
          <div className="flex items-center gap-2">
            <Check className="w-4 h-4 text-cyan-400 shrink-0" />
            <span>{toastMessage}</span>
          </div>
          <button onClick={() => setToastMessage(null)} className="text-cyan-400 font-bold ml-2">
            ✕
          </button>
        </div>
      )}

      {/* Top Header Normal vs Selection Mode */}
      {isSelectionMode ? (
        <div className="bg-[#0F1426] px-4 py-3 border-b border-cyan-500/30 flex items-center justify-between shrink-0 animate-in fade-in">
          <div className="flex items-center gap-3">
            <button
              onClick={() => {
                setIsSelectionMode(false);
                setSelectedMsgIds([]);
              }}
              className="p-1 rounded-lg hover:bg-white/10 text-slate-300"
            >
              <X className="w-5 h-5" />
            </button>
            <span className="font-bold text-sm text-cyan-300">
              {selectedMsgIds.length} selected
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                if (selectedMsgIds.length === messages.length) {
                  setSelectedMsgIds([]);
                } else {
                  setSelectedMsgIds(messages.map((m) => m.id));
                }
              }}
              className="text-xs px-2.5 py-1 rounded-lg bg-white/10 text-slate-200 hover:text-white"
            >
              {selectedMsgIds.length === messages.length ? 'Deselect All' : 'Select All'}
            </button>
            <button
              onClick={handleCopySelected}
              disabled={selectedMsgIds.length === 0}
              className="p-2 rounded-xl hover:bg-white/10 text-slate-300 disabled:opacity-40"
              title="Copy"
            >
              <Copy className="w-4 h-4" />
            </button>
            <button
              onClick={handleDeleteSelected}
              disabled={selectedMsgIds.length === 0}
              className="p-2 rounded-xl hover:bg-rose-500/20 text-rose-400 disabled:opacity-40"
              title="Delete"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      ) : (
        <div className="bg-[#0D1220] px-4 py-3 border-b border-white/[0.06] flex items-center justify-between relative">
          <div className="flex items-center gap-2.5">
            <button
              onClick={onBack}
              className="p-1 text-slate-400 hover:text-white rounded-lg transition-colors md:hidden"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => setIsGroupInfoOpen(true)}
              className="flex items-center gap-2.5 text-left group p-1 -ml-1 rounded-2xl hover:bg-white/5 active:scale-95 transition-all cursor-pointer focus:outline-none"
              title="Bonyeza kuona taarifa za kikundi (Group info)"
            >
              <div className="w-10 h-10 aspect-square rounded-[14px] bg-gradient-to-tr from-cyan-400 via-indigo-500 to-purple-600 p-0.5 flex items-center justify-center font-bold text-xs text-white group-hover:scale-105 group-hover:ring-2 group-hover:ring-cyan-400 transition-all shadow-sm">
                DT
              </div>
              <div>
                <h3 className="font-bold text-sm leading-tight text-white group-hover:text-cyan-300 transition-colors flex items-center gap-1.5">
                  <span>{conversation.groupName || 'Design Team'}</span>
                  {conversation.isLocked && (
                    <span
                      className="p-0.5 rounded bg-cyan-500/15 border border-cyan-500/30 text-cyan-400"
                      title="Kikundi Kimefungwa kwa PIN"
                    >
                      <Lock className="w-3 h-3" />
                    </span>
                  )}
                </h3>
                <p className="text-[11px] text-slate-400">12 members</p>
              </div>
            </button>
          </div>

          <div className="flex items-center gap-1.5 text-slate-300">
            {/* Read aloud */}
            <button
              onClick={handleReadMessages}
              className={`p-2 rounded-xl transition-colors ${
                isSpeaking ? 'bg-cyan-500/20 text-cyan-300' : 'hover:bg-white/5'
              }`}
              title="🔊 Sikiliza"
            >
              {isSpeaking ? <VolumeX className="w-4 h-4 text-cyan-400" /> : <Volume2 className="w-4 h-4" />}
            </button>

            {/* Group Voice Call */}
            <button
              onClick={() => {
                if (currentUser.id === 'guest') {
                  onOpenAuth?.('signup', 'Ili kupiga simu ya sauti ya kikundi, tafadhali jisajili au ingia kwanza.');
                  return;
                }
                onStartCall('voice');
              }}
              className="p-2 hover:bg-white/5 rounded-xl text-slate-200 hover:text-white transition-colors"
              title="Simu ya Sauti ya Kikundi"
            >
              <Phone className="w-4 h-4" />
            </button>

            {/* Group Video Call */}
            <button
              onClick={() => {
                if (currentUser.id === 'guest') {
                  onOpenAuth?.('signup', 'Ili kupiga simu ya video ya kikundi, tafadhali jisajili au ingia kwanza.');
                  return;
                }
                onStartCall('video');
              }}
              className="p-2 hover:bg-cyan-500/15 rounded-xl text-cyan-400 transition-colors"
              title="Simu ya Video ya Kikundi"
            >
              <Video className="w-4 h-4" />
            </button>

            {/* Delete Group Chat Button */}
            {confirmDeleteGroup ? (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    if (onDeleteConversation) onDeleteConversation(conversation.id);
                    setConfirmDeleteGroup(false);
                    onBack();
                  }}
                  className="px-2.5 py-1 rounded-lg bg-rose-500 text-white text-[10px] font-bold"
                >
                  Futa
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteGroup(false)}
                  className="px-2 py-1 rounded-lg bg-white/10 text-slate-300 text-[10px]"
                >
                  Ghairi
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDeleteGroup(true)}
                className="p-2 hover:bg-rose-500/20 text-slate-300 hover:text-rose-400 rounded-xl transition-colors"
                title="Futa Mazungumzo ya Kikundi"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}

            {/* In-chat search button */}
            <button
              onClick={() => setIsSearchOpen(!isSearchOpen)}
              className={`p-2 rounded-xl transition-colors ${
                isSearchOpen ? 'bg-cyan-500/20 text-cyan-300' : 'hover:bg-white/5'
              }`}
              title="Search"
            >
              <Search className="w-4 h-4" />
            </button>

            {/* 3-Dots Button Matching Image 5 */}
            <button
              onClick={() => setIsMoreMenuOpen(!isMoreMenuOpen)}
              className={`p-2 rounded-xl transition-colors ${
                isMoreMenuOpen ? 'bg-white/15 text-white' : 'hover:bg-white/5'
              }`}
              title="More options"
            >
              <MoreVertical className="w-4 h-4" />
            </button>
          </div>

          {/* 3-Dots Dropdown Menu */}
          <ChatRoomMoreMenu
            conversation={conversation}
            messages={messages}
            isOpen={isMoreMenuOpen}
            onClose={() => setIsMoreMenuOpen(false)}
            onOpenSearch={() => setIsSearchOpen(true)}
            onToggleSelectMode={() => {
              setIsSelectionMode(true);
              setSelectedMsgIds([]);
            }}
            onMute={(dur) => {
              if (onUpdateConversation) {
                onUpdateConversation({ ...conversation, mutedUntil: dur });
              }
              showToast(dur ? `Taarifa zimezimwa (${dur})` : 'Taarifa zimewashwa (Unmuted)');
            }}
            onToggleFavorite={() => {
              const nextFav = !conversation.isFavorite;
              if (onUpdateConversation) {
                onUpdateConversation({ ...conversation, isFavorite: nextFav });
              }
              showToast(nextFav ? 'Imeongezwa kwenye Vipendwa' : 'Imeondolewa kwenye Vipendwa');
            }}
            onAddToList={(listName) => {
              const currentLists = conversation.lists || [];
              const exists = currentLists.includes(listName);
              const nextLists = exists
                ? currentLists.filter((l) => l !== listName)
                : [...currentLists, listName];
              if (onUpdateConversation) {
                onUpdateConversation({ ...conversation, lists: nextLists });
              }
              showToast(exists ? `Imeondolewa kwenye ${listName}` : `Imeongezwa kwenye ${listName}`);
            }}
            onCloseChat={onBack}
            onStartCall={onStartCall}
            onBlock={() => {}}
            onClearChat={() => {
              setMessages([]);
              if (onUpdateConversation) {
                onUpdateConversation({
                  ...conversation,
                  lastMessage: 'Messages cleared',
                  unreadCount: 0,
                });
              }
              showToast('Jumbe za kikundi zimefutwa');
            }}
            onDeleteChat={() => {
              if (onDeleteConversation) {
                onDeleteConversation(conversation.id);
              }
              onBack();
            }}
            currentThemeId={currentThemeId}
            onSelectTheme={(themeId) => setCurrentThemeId(themeId)}
            disappearingTimer={disappearingTimer}
            onSetDisappearingTimer={(timer) => setDisappearingTimer(timer)}
            customLists={customLists}
            onCreateCustomList={(name) => {
              if (!customLists.includes(name)) setCustomLists((c) => [...c, name]);
            }}
            onShowToast={showToast}
            onOpenContactInfo={() => setIsGroupInfoOpen(true)}
          />
        </div>
      )}

      {/* Group Info Modal */}
      <ContactInfoModal
        isOpen={isGroupInfoOpen}
        onClose={() => setIsGroupInfoOpen(false)}
        conversation={conversation}
        currentUser={currentUser}
        messages={messages}
        onStartCall={onStartCall}
        onOpenSearch={() => setIsSearchOpen(true)}
        onUpdateConversation={onUpdateConversation}
        onDeleteConversation={onDeleteConversation}
        onClearChat={() => {
          setMessages([]);
          if (onUpdateConversation) {
            onUpdateConversation({
              ...conversation,
              lastMessage: 'Messages cleared',
              unreadCount: 0,
            });
          }
          showToast('Jumbe zote zimefutwa');
        }}
        currentThemeId={currentThemeId}
        onSelectTheme={(themeId) => setCurrentThemeId(themeId)}
        disappearingTimer={disappearingTimer}
        onSetDisappearingTimer={(timer) => setDisappearingTimer(timer)}
        customLists={customLists}
        onCreateCustomList={(name) => {
          if (!customLists.includes(name)) setCustomLists((c) => [...c, name]);
        }}
        onShowToast={showToast}
      />

      {/* Pinned Message Banner */}
      {pinnedMessage && (
        <div className="bg-[#12182B] border-b border-cyan-500/20 px-4 py-2 flex items-center justify-between z-10 animate-in slide-in-from-top-1">
          <div className="flex items-center gap-2 min-w-0">
            <Pin className="w-3.5 h-3.5 text-cyan-400 shrink-0 rotate-45" />
            <div className="min-w-0">
              <span className="text-[10px] text-cyan-300 font-bold block">Pinned message</span>
              <p className="text-xs text-slate-200 truncate">{pinnedMessage.text}</p>
            </div>
          </div>
          <button
            onClick={() => handlePinMessage(pinnedMessage)}
            className="p-1 rounded-full text-slate-400 hover:text-white"
            title="Unpin"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* In-Chat Search Bar */}
      {isSearchOpen && (
        <div className="bg-[#101424] px-4 py-2 border-b border-white/[0.08] flex items-center gap-2 animate-in slide-in-from-top-1">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            type="text"
            autoFocus
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search in group chat..."
            className="flex-1 bg-transparent text-xs text-white placeholder-slate-400 focus:outline-none"
          />
          {searchQuery && (
            <span className="text-[11px] text-cyan-400 font-mono px-2 py-0.5 rounded bg-cyan-500/10">
              {matchingMessageCount} found
            </span>
          )}
          <button
            onClick={() => {
              setIsSearchOpen(false);
              setSearchQuery('');
            }}
            className="p-1 rounded text-slate-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Disappearing Messages Notice Banner */}
      {disappearingTimer && (
        <div className="bg-cyan-950/40 border-b border-cyan-500/20 px-4 py-1.5 text-center text-[11px] text-cyan-300 font-medium flex items-center justify-center gap-1.5 shrink-0">
          <Clock className="w-3.5 h-3.5 text-cyan-400" />
          <span>Disappearing messages is active ({disappearingTimer}). New messages will disappear.</span>
        </div>
      )}

      {/* Quick Tabs matching Screenshot 7: Media, Files, Polls, Events */}
      <div className="grid grid-cols-4 gap-1 p-2 bg-[#090D18] border-b border-white/[0.04] text-xs font-semibold text-center">
        {[
          { id: 'media', label: 'Media', icon: ImageIcon },
          { id: 'files', label: 'Files', icon: FileText },
          { id: 'polls', label: 'Polls', icon: BarChart2 },
          { id: 'events', label: 'Events', icon: Calendar },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(activeTab === tab.id ? 'all' : (tab.id as any))}
              className={`flex items-center justify-center gap-1.5 py-1.5 rounded-xl transition-all ${
                isActive ? 'bg-cyan-500/20 text-cyan-300 font-bold' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Message Feed with Dynamic Theme Wallpaper */}
      <div
        className={`flex-1 overflow-y-auto p-4 space-y-4 transition-colors duration-300 ${activeTheme.wallpaperClass}`}
        style={activeTheme.wallpaperStyle}
      >
        {messages.map((msg) => {
          const isMe = msg.senderId === currentUser.id;
          const isSelected = selectedMsgIds.includes(msg.id);
          const isHighlighted =
            searchQuery.trim() && msg.text.toLowerCase().includes(searchQuery.toLowerCase());
          const reactionEntries = Object.entries(msg.reactions || {});

          return (
            <div
              key={msg.id}
              onClick={() => {
                if (isSelectionMode) toggleSelectMessage(msg.id);
              }}
              className={`flex items-end gap-2.5 group/msg ${isMe ? 'justify-end' : 'justify-start'} ${
                isSelectionMode ? 'cursor-pointer hover:opacity-90' : ''
              }`}
            >
              {/* Checkbox in selection mode */}
              {isSelectionMode && (
                <div className="self-center pr-1">
                  {isSelected ? (
                    <CheckSquare className="w-5 h-5 text-cyan-400 fill-cyan-400/20" />
                  ) : (
                    <Square className="w-5 h-5 text-slate-500" />
                  )}
                </div>
              )}

              {!isMe && (
                <SafeImage
                  src={msg.senderAvatar}
                  fallbackText={msg.senderName}
                  fallbackGradient="from-indigo-800 to-purple-900"
                  alt={msg.senderName || ''}
                  className="w-8 h-8 rounded-full object-cover shrink-0 ring-1 ring-white/10"
                />
              )}

              {/* Desktop hover action button */}
              {isMe && !isSelectionMode && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    const rect = e.currentTarget.getBoundingClientRect();
                    setMessageMenuState({
                      isOpen: true,
                      message: msg,
                      position: { x: rect.left - 180, y: rect.top },
                    });
                  }}
                  className="opacity-0 group-hover/msg:opacity-100 p-1 rounded-full hover:bg-white/10 text-slate-400 hover:text-white transition-opacity self-center"
                  title="Message actions"
                >
                  <Smile className="w-4 h-4" />
                </button>
              )}

              {/* Bubble with Long-Press & Right-Click Support */}
              <div
                onTouchStart={(e) => handleMessageTouchStart(msg, e)}
                onTouchEnd={handleMessageTouchEnd}
                onContextMenu={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setMessageMenuState({
                    isOpen: true,
                    message: msg,
                    position: { x: e.clientX, y: e.clientY },
                  });
                }}
                className={`relative max-w-[78%] rounded-2xl p-3 shadow-md transition-all cursor-pointer ${
                  isMe
                    ? `${activeTheme.userBubbleClass} rounded-br-none`
                    : `${activeTheme.otherBubbleClass} rounded-bl-none`
                } ${
                  isHighlighted
                    ? 'ring-2 ring-yellow-400 shadow-lg shadow-yellow-400/20'
                    : ''
                }`}
              >
                {!isMe && (
                  <p className="text-[11px] font-bold text-cyan-400 mb-1">{msg.senderName}</p>
                )}

                {/* Quoted Reply Preview inside bubble */}
                {msg.replyTo && (
                  <div className="mb-1.5 p-2 rounded-xl bg-black/25 border-l-2 border-cyan-400 text-[11px] text-slate-300">
                    <span className="font-bold text-cyan-300 block">{msg.replyTo.senderName}</span>
                    <p className="truncate opacity-80">{msg.replyTo.text}</p>
                  </div>
                )}

                {/* Attachment Card matching Screenshot 7 (project_final.psd 2.4 MB) */}
                {msg.messageType === 'document' ? (
                  <div className="flex items-center gap-3 p-2.5 rounded-xl bg-black/30 border border-white/10">
                    <div className="w-10 h-10 rounded-xl bg-blue-500/30 border border-blue-400 flex items-center justify-center font-bold text-white text-xs">
                      P
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-white truncate">{msg.fileName}</p>
                      <p className="text-[10px] text-slate-300 font-medium">{msg.fileSize}</p>
                    </div>
                  </div>
                ) : msg.messageType === 'image' || (msg.mediaUrl && msg.messageType !== 'video_note' && msg.messageType !== 'view_once_media') ? (
                  <div className="py-1 space-y-1.5">
                    <div
                      onClick={() => setFullscreenImage(msg.mediaUrl || null)}
                      className="rounded-xl overflow-hidden border border-white/10 bg-black/40 cursor-pointer max-h-60 sm:max-h-72 hover:opacity-95 transition-opacity group relative"
                    >
                      <img
                        src={msg.mediaUrl}
                        alt="Group photo"
                        className="w-full h-auto object-cover max-h-60 sm:max-h-72"
                        loading="lazy"
                      />
                      <div className="absolute inset-0 bg-black/25 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <span className="px-2.5 py-1 rounded-full bg-black/75 text-white text-[10px] font-semibold backdrop-blur-sm shadow-md">
                          🔍 Gusa kukuza picha
                        </span>
                      </div>
                    </div>
                    {msg.text && msg.text !== 'Picha' && (
                      <p className="text-xs leading-relaxed text-slate-100">{msg.text}</p>
                    )}
                  </div>
                ) : (
                  <p className="text-xs leading-relaxed">{msg.text}</p>
                )}

                <div className="flex items-center justify-end gap-1.5 mt-1 text-[10px] text-white/70">
                  {msg.isStarred && (
                    <Star className="w-3 h-3 text-yellow-400 fill-yellow-400 shrink-0" />
                  )}
                  {msg.isPinned && (
                    <Pin className="w-3 h-3 text-cyan-300 rotate-45 shrink-0" />
                  )}
                  <span>{msg.createdAt}</span>
                  {isMe && <CheckCheck className="w-3.5 h-3.5 text-cyan-300" />}
                </div>

                {/* Reaction Badges on Bottom Corner */}
                {reactionEntries.length > 0 && (
                  <div className="absolute -bottom-2 right-2 flex items-center gap-0.5 bg-[#171C2B] border border-white/10 rounded-full px-1.5 py-0.5 shadow-md">
                    {reactionEntries.map(([emoji, userIds]) => (
                      <span key={emoji} className="text-xs">
                        {emoji} {userIds.length > 1 ? userIds.length : ''}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Other side desktop hover button */}
              {!isMe && !isSelectionMode && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    const rect = e.currentTarget.getBoundingClientRect();
                    setMessageMenuState({
                      isOpen: true,
                      message: msg,
                      position: { x: rect.right + 10, y: rect.top },
                    });
                  }}
                  className="opacity-0 group-hover/msg:opacity-100 p-1 rounded-full hover:bg-white/10 text-slate-400 hover:text-white transition-opacity self-center"
                  title="Message actions"
                >
                  <Smile className="w-4 h-4" />
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Reply Banner above Input Box */}
      {replyingToMessage && (
        <div className="bg-[#101526] px-4 py-2 border-t border-cyan-500/20 flex items-center justify-between text-xs animate-in slide-in-from-bottom-2">
          <div className="flex items-center gap-2 min-w-0">
            <CornerUpLeft className="w-4 h-4 text-cyan-400 shrink-0" />
            <div className="min-w-0">
              <span className="font-bold text-cyan-300 text-[11px] block">
                Replying to {replyingToMessage.senderName || 'Member'}
              </span>
              <p className="text-slate-300 truncate">{replyingToMessage.text}</p>
            </div>
          </div>
          <button
            onClick={() => setReplyingToMessage(null)}
            className="p-1 rounded-full text-slate-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Input Bar or Guest Prompt Bar */}
      {currentUser.id === 'guest' ? (
        <div className="p-3 bg-[#0D1220] border-t border-cyan-500/30 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-lg animate-in slide-in-from-bottom-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-cyan-500/20 to-blue-500/20 border border-cyan-500/30 text-cyan-400 flex items-center justify-center shrink-0">
              <Lock className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-white truncate flex items-center gap-1.5">
                <span>Hali ya Kuangalia Kikundi</span>
                <span className="text-[10px] font-normal px-1.5 py-0.5 rounded-full bg-cyan-500/10 text-cyan-300 border border-cyan-500/20">Mgeni</span>
              </p>
              <p className="text-[11px] text-slate-300 truncate">
                Ili kutuma ujumbe kwenye kikundi cha <strong className="text-cyan-300">{conversation.groupName || 'Zenia'}</strong>, jisajili au ingia:
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto">
            <button
              type="button"
              onClick={() =>
                onOpenAuth?.(
                  'signup',
                  `Jisajili ili uweze kuchati na kutuma ujumbe kwenye kikundi cha ${conversation.groupName || 'Zenia'}`
                )
              }
              className="flex-1 sm:flex-initial px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-400 via-blue-500 to-indigo-600 hover:from-cyan-300 hover:to-indigo-500 text-slate-950 font-black text-xs shadow-md shadow-cyan-500/20 hover:scale-105 active:scale-95 transition-all flex items-center justify-center gap-1.5"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Jisajili</span>
            </button>
            <button
              type="button"
              onClick={() =>
                onOpenAuth?.(
                  'signin',
                  `Ingia ili uweze kuchati na kutuma ujumbe kwenye kikundi cha ${conversation.groupName || 'Zenia'}`
                )
              }
              className="flex-1 sm:flex-initial px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white font-semibold text-xs border border-white/10 active:scale-95 transition-all flex items-center justify-center gap-1.5"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Ingia</span>
            </button>
          </div>
        </div>
      ) : (
        <form
          onSubmit={handleSendMessage}
          className="p-2 sm:p-3 bg-[#0D1220] border-t border-white/[0.06] flex items-center gap-1.5 sm:gap-2"
        >
          {/* Direct Camera Button (1-tap mobile snap) */}
          <label
            className="p-1.5 sm:p-2 text-emerald-400 hover:text-emerald-300 transition-colors cursor-pointer rounded-xl bg-white/5 flex items-center justify-center shrink-0 active:scale-95"
            title="Piga Picha kwa Kamera"
          >
            <Camera className="w-4 h-4 sm:w-5 sm:h-5" />
            <input
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={handleImageFileSelect}
            />
          </label>

          {/* Direct Gallery Button (1-tap mobile photo picker) */}
          <label
            className="p-1.5 sm:p-2 text-cyan-400 hover:text-cyan-300 transition-colors cursor-pointer rounded-xl bg-white/5 flex items-center justify-center shrink-0 active:scale-95"
            title="Weka Picha kutoka Simuni"
          >
            <ImageIcon className="w-4 h-4 sm:w-5 sm:h-5" />
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleImageFileSelect}
            />
          </label>

          <div className="flex-1 relative">
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder={replyingToMessage ? "Andika jibu lako..." : "Type a message..."}
              className="w-full bg-[#151C2E] border border-white/[0.08] rounded-2xl pl-4 pr-10 py-2.5 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-cyan-400"
            />
            <button
              type="button"
              onClick={() => {
                const newDoc: ChatMessage = {
                  id: `doc_${Date.now()}`,
                  conversationId: conversation.id,
                  senderId: currentUser.id,
                  senderName: 'You',
                  text: 'project_final.psd',
                  messageType: 'document',
                  fileName: 'project_final.psd',
                  fileSize: '2.4 MB',
                  createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                };
                setMessages((prev) => [...prev, newDoc]);
              }}
              className="absolute right-3 top-2.5 text-slate-400 hover:text-white"
              title="Attach file"
            >
              <Paperclip className="w-4 h-4" />
            </button>
          </div>

          {inputText.trim() ? (
            <button
              type="submit"
              className="p-2.5 rounded-full bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-lg active:scale-95 transition-transform"
            >
              <Send className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              className="p-2 text-slate-400 hover:text-white"
            >
              <Mic className="w-5 h-5" />
            </button>
          )}
        </form>
      )}

      {/* MESSAGE CONTEXT MENU */}
      {messageMenuState.isOpen && messageMenuState.message && (
        <MessageActionMenu
          message={messageMenuState.message}
          position={messageMenuState.position}
          isOpen={messageMenuState.isOpen}
          onClose={() =>
            setMessageMenuState({
              isOpen: false,
              message: null,
              position: { x: 0, y: 0 },
            })
          }
          onReply={handleReplyMessage}
          onCopy={handleCopyMessage}
          onReact={handleReactMessage}
          onForward={handleForwardMessage}
          onPin={handlePinMessage}
          onAskAI={handleOpenAskAI}
          onStar={handleStarMessage}
          onReport={handleReportMessage}
          onDelete={handleDeleteMessage}
          availableConversations={INITIAL_CONVERSATIONS}
        />
      )}

      {/* ASK ZENIA AI MODAL */}
      {aiModalMessage && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="w-full max-w-md bg-[#121626] border border-cyan-500/30 rounded-3xl p-6 shadow-2xl animate-in zoom-in-95 flex flex-col">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-cyan-500 to-indigo-600 flex items-center justify-center text-white shadow-md shadow-cyan-500/30">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-white">Ask Zenia AI</h3>
                  <p className="text-[11px] text-cyan-300">Smart message assistance</p>
                </div>
              </div>
              <button
                onClick={() => setAiModalMessage(null)}
                className="p-1 rounded-full text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 rounded-2xl bg-black/40 border border-white/5 mb-3 text-xs text-slate-300 italic">
              "{aiModalMessage.text}"
            </div>

            {/* Quick Actions */}
            <div className="flex flex-wrap gap-1.5 mb-3">
              {[
                {
                  label: '💬 Pendekeza jibu (Smart Reply)',
                  prompt: `Pendekeza majibu 2 ya kitaalamu kwa kikundi kuhusu: "${aiModalMessage.text}"`,
                },
                {
                  label: '💡 Fafanua (Explain)',
                  prompt: `Fafanua kwa ufupi maana ya ujumbe huu: "${aiModalMessage.text}"`,
                },
                {
                  label: '🌍 Tafsiri (Translate)',
                  prompt: `Tafsiri ujumbe huu kati ya Kiswahili na Kiingereza: "${aiModalMessage.text}"`,
                },
              ].map((item) => (
                <button
                  key={item.label}
                  onClick={() => handleRunAIQuery(item.prompt)}
                  className="text-[11px] px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-cyan-500/20 hover:text-cyan-300 border border-white/5 text-slate-300 transition-colors"
                >
                  {item.label}
                </button>
              ))}
            </div>

            {/* AI Output Card */}
            <div className="p-3.5 rounded-2xl bg-[#0B0F1C] border border-cyan-500/20 text-xs text-slate-200 min-h-[90px] mb-4 flex flex-col justify-between">
              {isAILoading ? (
                <div className="flex items-center gap-2 text-cyan-400 py-4 justify-center">
                  <div className="w-4 h-4 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin" />
                  <span>Zenia AI inachakata...</span>
                </div>
              ) : (
                <p className="whitespace-pre-line leading-relaxed">
                  {aiResponse || 'Chagua kitendo hapo juu kupata msaada wa Zenia AI papo hapo.'}
                </p>
              )}
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => {
                  if (aiResponse) {
                    setInputText(aiResponse);
                    setAiModalMessage(null);
                    showToast('Jibu limewekwa kwenye kisanduku cha ujumbe!');
                  }
                }}
                disabled={!aiResponse || isAILoading}
                className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 disabled:opacity-40 text-slate-950 font-bold text-xs"
              >
                Tumia kama Jibu (Use as Reply)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Photo Attachment Preview & Caption Modal for Group Chat */}
      {pendingImage && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/85 backdrop-blur-md p-3 sm:p-4 animate-in fade-in">
          <div className="w-full max-w-lg bg-[#0E1424] border border-white/10 rounded-3xl p-4 sm:p-5 shadow-2xl flex flex-col max-h-[92vh] overflow-hidden">
            <div className="flex items-center justify-between pb-3 border-b border-white/10 shrink-0">
              <div className="flex items-center gap-2">
                <Camera className="w-4 h-4 text-cyan-400" />
                <h4 className="font-bold text-sm text-white">Tuma Picha Kwenye Kikundi</h4>
              </div>
              <button
                type="button"
                onClick={() => setPendingImage(null)}
                className="p-1.5 rounded-full bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-3 space-y-3">
              <div className="relative rounded-2xl overflow-hidden bg-black/60 border border-white/10 flex items-center justify-center max-h-[46vh]">
                <img
                  src={pendingImage.dataUrl}
                  alt="Preview"
                  className="w-full h-full max-h-[46vh] object-contain"
                />
              </div>

              <input
                type="text"
                value={pendingImage.caption}
                onChange={(e) => setPendingImage({ ...pendingImage, caption: e.target.value })}
                placeholder="Andika maelezo ya picha (caption)..."
                className="w-full bg-[#182038] border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-cyan-400"
                autoFocus
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-white/10 shrink-0">
              <button
                type="button"
                onClick={() => setPendingImage(null)}
                className="px-4 py-2 rounded-xl text-xs text-slate-300 hover:bg-white/5"
              >
                Ghairi
              </button>
              <button
                type="button"
                onClick={handleSendPendingImage}
                className="px-5 py-2 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow-lg shadow-cyan-500/20 hover:scale-105 active:scale-95 transition-all"
              >
                <Send className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>Tuma Picha</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Fullscreen Photo Lightbox Modal for Group Chat */}
      {fullscreenImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 backdrop-blur-md p-2 sm:p-4 animate-in fade-in"
          onClick={() => setFullscreenImage(null)}
        >
          <button
            type="button"
            onClick={() => setFullscreenImage(null)}
            className="absolute top-4 right-4 p-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition-all z-10"
          >
            <X className="w-6 h-6" />
          </button>
          <img
            src={fullscreenImage}
            alt="Full view"
            className="max-w-full max-h-[90vh] object-contain rounded-2xl shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
};
