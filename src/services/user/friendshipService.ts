import { collection, doc, onSnapshot, setDoc, deleteDoc, getDocs, query, limit } from 'firebase/firestore';
import { db } from '../firebase/config';
import { FriendshipStatus, FriendRelationship } from '../../types';
import { userService } from './userService';

const FRIENDSHIPS_STORAGE_KEY = 'zenia_friend_relationships_v3';
const FRIENDSHIP_EVENT = 'zenia_friendship_updated';

// Cross-tab broadcast channel for immediate multi-window syncing
const friendshipBroadcast =
  typeof window !== 'undefined' && 'BroadcastChannel' in window
    ? new BroadcastChannel('zenia_friendship_channel')
    : null;

export const ADMIN_CANONICAL_ID = '7w6ldhpczBOVpimURqrpQ3C';
export const SAVEGAMOUR_CANONICAL_ID = 'FCXkMkn1moZ5Vd8SR1IZuXJLDV42';

export function normalizeUserId(id?: string | null): string {
  if (!id || typeof id !== 'string') return '';
  const clean = id.trim();
  const lower = clean.toLowerCase();

  // Primary Admin unified aliases:
  if (
    clean === 'current_user_id' ||
    clean === ADMIN_CANONICAL_ID ||
    lower === ADMIN_CANONICAL_ID.toLowerCase() ||
    lower === 'amytzee@gmail.com' ||
    lower === 'amytzee' ||
    lower === 'user_amytzee' ||
    clean === 'user_amina_1' ||
    clean === 'user_amina_kaunga' ||
    clean === 'amina_kaunga'
  ) {
    return ADMIN_CANONICAL_ID;
  }

  // Savegamour unified aliases (supporting both 28-char and 24-char forms):
  if (
    clean === SAVEGAMOUR_CANONICAL_ID ||
    lower === SAVEGAMOUR_CANONICAL_ID.toLowerCase() ||
    clean === 'FCXkMkn1moZ5Vd8SR1IZuXJL' ||
    lower === 'fcxkmkn1moz5vd8sr1izuxjl' ||
    lower === 'savegamour@gmail.com' ||
    lower === 'savegamour' ||
    lower === 'user_savegamour' ||
    lower.includes('fcxkmkn1mo')
  ) {
    return SAVEGAMOUR_CANONICAL_ID;
  }

  if (lower === 'user_sarah' || lower === 'u_3' || lower === 'sarah_m' || lower === 'user_sarah_mwangi' || lower === 'sarah@soundwave.tz') return 'user_sarah_m';
  if (lower === 'user_alex' || lower === 'u_2' || lower === 'alex_k' || lower === 'user_alex_kanyama' || lower === 'alex.kanyama@zenia.app') return 'user_alex_k';
  if (lower === 'u_1' || lower === 'fresh_kk' || lower === 'user_freshkk' || lower === 'fresh.kk@zenia.app') return 'user_fresh_kk';
  if (lower === 'u_4' || lower === 'baraka_moto' || lower === 'user_baraka') return 'user_baraka_m';
  return clean;
}

export function buildCanonicalConversationId(id1: string, id2: string): string {
  const norm1 = normalizeUserId(id1);
  const norm2 = normalizeUserId(id2);
  return `conv_${[norm1, norm2].sort().join('_')}`;
}

export function matchesUser(
  query?: string | null,
  fieldId?: string | null,
  details?: { id?: string; email?: string; username?: string; displayName?: string } | null
): boolean {
  if (!query || typeof query !== 'string') return false;
  const q = query.trim().toLowerCase();
  const normQ = normalizeUserId(query);

  // Both match admin canonical identity
  const isQueryAdmin =
    normQ === ADMIN_CANONICAL_ID ||
    q === 'current_user_id' ||
    q === 'amytzee' ||
    q === 'amytzee@gmail.com' ||
    q === ADMIN_CANONICAL_ID.toLowerCase();

  // Both match savegamour canonical identity
  const isQuerySavegamour =
    normQ === SAVEGAMOUR_CANONICAL_ID ||
    q === 'savegamour' ||
    q === 'savegamour@gmail.com' ||
    q === SAVEGAMOUR_CANONICAL_ID.toLowerCase() ||
    q.includes('fcxkmkn1mo');

  if (fieldId && typeof fieldId === 'string') {
    const fId = fieldId.trim().toLowerCase();
    if (fId === q) return true;
    if (normQ && normalizeUserId(fieldId) === normQ) return true;
    if (
      isQueryAdmin &&
      (normalizeUserId(fieldId) === ADMIN_CANONICAL_ID ||
        fId === 'current_user_id' ||
        fId === 'amytzee' ||
        fId === 'amytzee@gmail.com' ||
        fId === ADMIN_CANONICAL_ID.toLowerCase())
    ) {
      return true;
    }
    if (
      isQuerySavegamour &&
      (normalizeUserId(fieldId) === SAVEGAMOUR_CANONICAL_ID ||
        fId === 'savegamour' ||
        fId === 'savegamour@gmail.com' ||
        fId === SAVEGAMOUR_CANONICAL_ID.toLowerCase() ||
        fId.includes('fcxkmkn1mo'))
    ) {
      return true;
    }
  }

  if (details && typeof details === 'object') {
    if (details.id && typeof details.id === 'string') {
      const dId = details.id.trim().toLowerCase();
      if (dId === q) return true;
      if (normQ && normalizeUserId(details.id) === normQ) return true;
      if (
        isQueryAdmin &&
        (normalizeUserId(details.id) === ADMIN_CANONICAL_ID ||
          dId === 'current_user_id' ||
          dId === 'amytzee' ||
          dId === 'amytzee@gmail.com' ||
          dId === ADMIN_CANONICAL_ID.toLowerCase())
      ) {
        return true;
      }
      if (
        isQuerySavegamour &&
        (normalizeUserId(details.id) === SAVEGAMOUR_CANONICAL_ID ||
          dId === 'savegamour' ||
          dId === 'savegamour@gmail.com' ||
          dId === SAVEGAMOUR_CANONICAL_ID.toLowerCase())
      ) {
        return true;
      }
    }
    if (details.email && typeof details.email === 'string') {
      const dEmail = details.email.trim().toLowerCase();
      if (dEmail === q) return true;
      if (isQueryAdmin && dEmail === 'amytzee@gmail.com') return true;
      if (isQuerySavegamour && dEmail === 'savegamour@gmail.com') return true;
    }
    if (details.username && typeof details.username === 'string') {
      const dUser = details.username.trim().toLowerCase();
      if (dUser === q) return true;
      if (isQueryAdmin && (dUser === 'amytzee' || dUser.includes('amytzee'))) return true;
      if (isQuerySavegamour && (dUser === 'savegamour' || dUser.includes('savegamour'))) return true;
    }
    if (details.displayName && typeof details.displayName === 'string') {
      if (isQueryAdmin && details.displayName.toLowerCase().includes('amytzee')) return true;
      if (isQuerySavegamour && details.displayName.toLowerCase().includes('savegamour')) return true;
    }
  }

  return false;
}

export function makeRelId(id1: string, id2: string): string {
  const norm1 = normalizeUserId(id1).replace(/[\/\\\s]/g, '_');
  const norm2 = normalizeUserId(id2).replace(/[\/\\\s]/g, '_');
  const [first, second] = [norm1, norm2].sort();
  return `${first}___${second}`;
}

const LEGACY_ADMIN_ID = '7w6ldhpczBOVpimURqrpQ3C';
const LEGACY_SAVEGAMOUR_IDS = ['FCXkMkn1moZ5Vd8SR1IZuXJLDV42', 'FCXkMkn1moZ5Vd8SR1IZuXJL'];

const DEFAULT_RELATIONSHIPS: Record<string, FriendRelationship> = {};

function sanitizeDocId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
}

function getRelTimestamp(rel?: FriendRelationship | null): number {
  if (!rel) return 0;
  const ts = Date.parse(rel.updatedAt || rel.createdAt || '');
  return Number.isNaN(ts) ? 0 : ts;
}

/**
 * Recursively remove undefined values because Cloud Firestore setDoc() throws on undefined fields.
 */
function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const clean: Record<string, any> = {};
    Object.entries(value as Record<string, any>).forEach(([k, v]) => {
      if (v !== undefined) {
        clean[k] = stripUndefined(v);
      }
    });
    return clean as T;
  }
  return value;
}

class FriendshipServiceImpl {
  private listeners: Set<() => void> = new Set();
  private relationships: Record<string, FriendRelationship> = {};
  private unsubscribeFirestore: (() => void) | null = null;
  private hasInitializedFirestore = false;
  private currentIdentity: { id: string; email?: string; username?: string; displayName?: string } | null = null;

  constructor() {
    this.relationships = this.loadFromStorage();

    // Listen for storage changes from other browser tabs
    if (typeof window !== 'undefined') {
      window.addEventListener('storage', (e) => {
        if (e.key === FRIENDSHIPS_STORAGE_KEY) {
          this.relationships = this.loadFromStorage();
          this.notifyListeners();
        }
      });

      if (friendshipBroadcast) {
        friendshipBroadcast.addEventListener('message', () => {
          this.relationships = this.loadFromStorage();
          this.notifyListeners();
        });
      }

      window.addEventListener(FRIENDSHIP_EVENT, () => {
        this.relationships = this.loadFromStorage();
        this.notifyListeners();
      });
    }

    // Initialize real-time Cloud Firestore sync
    this.initFirestoreSync();
  }

  /**
   * Register the currently authenticated user's full identity so real Firebase Auth UIDs
   * always match email/username-based relationship records.
   */
  public setCurrentUser(
    user?: { id?: string; email?: string; username?: string; displayName?: string } | null
  ) {
    if (!user || !user.id || user.id === 'guest') {
      this.currentIdentity = null;
      return;
    }
    this.currentIdentity = {
      id: user.id,
      email: user.email?.trim().toLowerCase() || '',
      username: user.username?.trim().toLowerCase() || '',
      displayName: user.displayName?.trim() || '',
    };
    this.notifyListeners();
  }

  /**
   * Resolve email / identity hints for any userId (from current session or local user cache).
   */
  private resolveIdentityHints(userId: string): { id: string; email?: string; username?: string } {
    const cleanId = (userId || '').trim();
    const lowerId = cleanId.toLowerCase();

    if (this.currentIdentity && (this.currentIdentity.id === cleanId || this.currentIdentity.email === lowerId)) {
      return this.currentIdentity;
    }

    // Check locally cached Firestore user directory without creating circular imports
    if (typeof window !== 'undefined') {
      try {
        const raw = localStorage.getItem('zenia_firestore_users_cache');
        if (raw) {
          const list = JSON.parse(raw) as Array<{ id?: string; email?: string; username?: string }>;
          const found = list.find(
            (u) =>
              u.id === cleanId ||
              (u.email && u.email.toLowerCase() === lowerId) ||
              (u.username && u.username.toLowerCase() === lowerId)
          );
          if (found) {
            return {
              id: found.id || cleanId,
              email: found.email?.trim().toLowerCase() || '',
              username: found.username?.trim().toLowerCase() || '',
            };
          }
        }
      } catch {}
    }

    if (cleanId === LEGACY_ADMIN_ID || lowerId === 'amytzee@gmail.com' || lowerId === 'amytzee') {
      return { id: cleanId, email: 'amytzee@gmail.com', username: 'amytzee' };
    }
    if (
      LEGACY_SAVEGAMOUR_IDS.includes(cleanId) ||
      lowerId.includes('fcxkmkn1mo') ||
      lowerId === 'savegamour@gmail.com' ||
      lowerId === 'savegamour'
    ) {
      return { id: cleanId, email: 'savegamour@gmail.com', username: 'savegamour' };
    }

    return {
      id: cleanId,
      email: cleanId.includes('@') ? lowerId : '',
    };
  }

  /**
   * Authoritative match check: does `userId` refer to the party represented by (`fieldId`, `details`)?
   * Uses real UID match, canonical legacy alias match, and exact email match.
   */
  private matchesParty(
    userId?: string | null,
    fieldId?: string | null,
    details?: { id?: string; email?: string; username?: string; displayName?: string } | null
  ): boolean {
    if (!userId) return false;
    const hints = this.resolveIdentityHints(userId);
    const uId = hints.id.trim().toLowerCase();
    const uEmail = (hints.email || '').trim().toLowerCase();
    const fId = (fieldId || '').trim().toLowerCase();
    const dId = (details?.id || '').trim().toLowerCase();
    const dEmail = (details?.email || '').trim().toLowerCase();

    if (fId && (fId === uId || fId === userId.trim().toLowerCase())) return true;
    if (dId && (dId === uId || dId === userId.trim().toLowerCase())) return true;

    // Exact email match bridges old legacy IDs and real Firebase Auth UIDs reliably
    if (uEmail && dEmail && uEmail === dEmail) return true;
    if (uEmail && fId && uEmail === fId) return true;
    if (uEmail === 'amytzee@gmail.com') {
      if (fId === LEGACY_ADMIN_ID.toLowerCase() || dId === LEGACY_ADMIN_ID.toLowerCase()) return true;
      if (fId === 'current_user_id' || dId === 'current_user_id') return true;
      if (fId === 'amytzee' || fId === 'amytzee@gmail.com') return true;
    }
    if (uEmail === 'savegamour@gmail.com') {
      if (
        LEGACY_SAVEGAMOUR_IDS.some((lid) => fId === lid.toLowerCase() || dId === lid.toLowerCase()) ||
        fId.includes('fcxkmkn1mo') ||
        dId.includes('fcxkmkn1mo') ||
        fId === 'savegamour' ||
        fId === 'savegamour@gmail.com'
      ) {
        return true;
      }
    }

    // Fallback to shared matchesUser helper (handles demo aliases)
    if (matchesUser(userId, fieldId, details)) return true;
    if (uEmail && matchesUser(uEmail, fieldId, details)) return true;
    return false;
  }

  private getSenderParty(rel: FriendRelationship): {
    id: string;
    details?: FriendRelationship['senderDetails'];
  } {
    const reqBy = rel.requestedBy || rel.senderDetails?.id || rel.userA;
    if (rel.senderDetails && this.matchesParty(reqBy, rel.senderDetails.id, rel.senderDetails)) {
      return { id: reqBy, details: rel.senderDetails };
    }
    return { id: reqBy, details: undefined };
  }

  private getReceiverParty(rel: FriendRelationship): {
    id: string;
    details?: FriendRelationship['receiverDetails'];
  } {
    const reqBy = rel.requestedBy || rel.senderDetails?.id || rel.userA;
    // IMPORTANT: Do NOT pass rel.senderDetails when testing rel.userA/rel.userB,
    // otherwise senderDetails.id always matches reqBy and forces receiverId to rel.userB!
    const isSenderUserA = this.matchesParty(reqBy, rel.userA, null);
    const isSenderUserB = this.matchesParty(reqBy, rel.userB, null);
    let receiverId = isSenderUserA ? rel.userB : isSenderUserB ? rel.userA : '';

    const validReceiverDetails =
      rel.receiverDetails && !this.matchesParty(reqBy, rel.receiverDetails.id, rel.receiverDetails)
        ? rel.receiverDetails
        : undefined;

    if (!receiverId) {
      receiverId = validReceiverDetails?.id || (rel.userA === reqBy ? rel.userB : rel.userA);
    }

    return { id: receiverId, details: validReceiverDetails };
  }

  /**
   * Public helper so UI views always identify sender and receiver accurately even when userA/userB are reversed.
   */
  public getRequestParties(rel: FriendRelationship) {
    const sender = this.getSenderParty(rel);
    const receiver = this.getReceiverParty(rel);
    return {
      senderId: sender.id,
      senderDetails: sender.details,
      receiverId: receiver.id,
      receiverDetails: receiver.details,
    };
  }

  private buildCanonicalPairKey(
    a: { id: string; email?: string },
    b: { id: string; email?: string }
  ): string {
    const emailA = (a.email || this.resolveIdentityHints(a.id).email || '').trim().toLowerCase();
    const emailB = (b.email || this.resolveIdentityHints(b.id).email || '').trim().toLowerCase();
    if (emailA && emailB && emailA !== emailB) {
      return [sanitizeDocId(emailA), sanitizeDocId(emailB)].sort().join('___');
    }
    return makeRelId(a.id, b.id);
  }

  /**
   * Real-time Cloud Firestore synchronizer
   * Automatically streams all friendships and friend requests from the shared Firestore
   * database across devices, accounts, and browsers.
   */
  public initFirestoreSync() {
    if (this.hasInitializedFirestore) return;
    this.hasInitializedFirestore = true;

    try {
      const friendshipsCol = query(collection(db, 'friendships'), limit(200));
      this.unsubscribeFirestore = onSnapshot(
        friendshipsCol,
        (snapshot) => {
          const nextMap: Record<string, FriendRelationship> = {};
          snapshot.forEach((docSnap) => {
            const data = docSnap.data() as FriendRelationship;
            nextMap[docSnap.id] = {
              ...data,
              id: docSnap.id,
            };
          });
          this.relationships = nextMap;
          this.saveToStorage(this.relationships, false);
          this.notifyListeners();
        },
        (error) => {
          console.warn('Firestore friendships real-time sync notice:', error);
        }
      );
    } catch (err) {
      console.warn('Could not initialize Firestore friendships listener:', err);
    }
  }

  private loadFromStorage(): Record<string, FriendRelationship> {
    if (typeof window === 'undefined') return { ...DEFAULT_RELATIONSHIPS };
    try {
      const raw = localStorage.getItem(FRIENDSHIPS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, FriendRelationship>;
        return parsed && typeof parsed === 'object' ? { ...parsed } : {};
      }
    } catch (e) {
      console.warn('Failed to parse relationships from localStorage', e);
    }
    return {};
  }

  private saveToStorage(data: Record<string, FriendRelationship>, broadcast = true) {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(FRIENDSHIPS_STORAGE_KEY, JSON.stringify(data));
      if (broadcast) {
        window.dispatchEvent(new CustomEvent(FRIENDSHIP_EVENT));
        if (friendshipBroadcast) {
          friendshipBroadcast.postMessage({ type: 'SYNC' });
        }
      }
    } catch (e) {
      console.warn('Failed to save relationships to localStorage', e);
    }
  }

  private notifyListeners() {
    this.listeners.forEach((listener) => {
      try {
        listener();
      } catch (err) {
        console.error('Error in friendship listener:', err);
      }
    });
  }

  /**
   * Subscribe to friendship state updates
   */
  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /**
   * Find all matching relationship records between two users (supports legacy + real UIDs + emails).
   */
  private findAllRelationships(user1: string, user2: string): FriendRelationship[] {
    if (!user1 || !user2) return [];
    const results: FriendRelationship[] = [];

    Object.values(this.relationships).forEach((rel) => {
      const sender = this.getSenderParty(rel);
      const receiver = this.getReceiverParty(rel);

      const u1IsSender = this.matchesParty(user1, sender.id, sender.details);
      const u1IsReceiver = this.matchesParty(user1, receiver.id, receiver.details);
      const u2IsSender = this.matchesParty(user2, sender.id, sender.details);
      const u2IsReceiver = this.matchesParty(user2, receiver.id, receiver.details);

      if ((u1IsSender && u2IsReceiver) || (u1IsReceiver && u2IsSender)) {
        results.push(rel);
      }
    });

    return results.sort((a, b) => getRelTimestamp(b) - getRelTimestamp(a));
  }

  /**
   * Helper to get the most authoritative/recent relationship between two target users
   */
  private findRelationship(user1: string, user2: string): FriendRelationship | null {
    const matches = this.findAllRelationships(user1, user2);
    if (matches.length === 0) return null;
    // Prefer confirmed friendship if present, otherwise most recent record
    const confirmed = matches.find((r) => r.status === 'friends');
    if (confirmed) return confirmed;
    const pending = matches.find((r) => r.status === 'pending');
    if (pending) return pending;
    return matches[0];
  }

  /**
   * Determine exact friendship status between two users
   */
  public getFriendshipStatus(currentUserId: string, targetUserId: string): FriendshipStatus {
    if (!currentUserId || !targetUserId || currentUserId === targetUserId) {
      return 'friends'; // Same user always has full access to own items
    }

    if (currentUserId === 'guest') {
      return 'none';
    }

    if (userService.isIdentifierDeleted(targetUserId)) {
      return 'none';
    }

    // Also guard if both IDs represent the same user via email
    const meHints = this.resolveIdentityHints(currentUserId);
    const targetHints = this.resolveIdentityHints(targetUserId);
    if (meHints.email && targetHints.email && meHints.email === targetHints.email) {
      return 'friends';
    }

    const rel = this.findRelationship(currentUserId, targetUserId);
    if (!rel || rel.status === 'none' || rel.status === 'declined') {
      return 'none';
    }

    if (rel.status === 'friends') {
      return 'friends';
    }

    if (rel.status === 'pending') {
      const sender = this.getSenderParty(rel);
      const isRequestedByMe = this.matchesParty(currentUserId, sender.id, sender.details);
      return isRequestedByMe ? 'pending_sent' : 'pending_received';
    }

    return 'none';
  }

  /**
   * Simple boolean: Are user A and user B mutual friends?
   */
  public areFriends(userAId: string, userBId: string): boolean {
    return this.getFriendshipStatus(userAId, userBId) === 'friends';
  }

  /**
   * Delete duplicate/stale pending request notifications for a relationship pair (both deterministic and legacy IDs).
   */
  private async deleteRequestNotifications(
    relIds: string[],
    extra?: {
      notificationId?: string;
      senderId?: string;
      senderEmail?: string;
      receiverId?: string;
      receiverEmail?: string;
    }
  ): Promise<void> {
    const targetDocIds = new Set<string>();
    relIds.filter(Boolean).forEach((id) => targetDocIds.add(`notif_freq_${sanitizeDocId(id)}`));
    if (extra?.notificationId) targetDocIds.add(extra.notificationId);

    // Also sweep matching legacy random-ID friend_request notifications for this pair
    try {
      const snap = await getDocs(query(collection(db, 'notifications'), limit(100)));
      const relIdSet = new Set(relIds.filter(Boolean));
      const sEmail = (extra?.senderEmail || '').trim().toLowerCase();
      const rEmail = (extra?.receiverEmail || '').trim().toLowerCase();

      snap.forEach((docSnap) => {
        const d = docSnap.data() as any;
        const titleLower = String(d.title || '').toLowerCase();
        const isFriendReq = titleLower.includes('ombi jipya la urafiki') || d.data?.kind === 'friend_request';
        if (!isFriendReq) return;

        const docRelId = d.data?.friendshipId;
        if (docRelId && relIdSet.has(docRelId)) {
          targetDocIds.add(docSnap.id);
          return;
        }

        const docSenderId = String(d.senderId || d.data?.senderId || '').trim();
        const docSenderEmail = String(d.senderEmail || d.data?.senderEmail || '').trim().toLowerCase();
        const docUserId = String(d.userId || '').trim();
        const docRecipientEmail = String(d.recipientEmail || '').trim().toLowerCase();

        const senderMatches =
          (extra?.senderId && this.matchesParty(extra.senderId, docSenderId, { id: docSenderId, email: docSenderEmail })) ||
          (sEmail && docSenderEmail === sEmail);
        const receiverMatches =
          (extra?.receiverId && this.matchesParty(extra.receiverId, docUserId, { id: docUserId, email: docRecipientEmail })) ||
          (rEmail && docRecipientEmail === rEmail);

        if (senderMatches && receiverMatches) {
          targetDocIds.add(docSnap.id);
        }
      });
    } catch (e) {
      console.warn('Could not sweep legacy request notifications:', e);
    }

    await Promise.all(
      Array.from(targetDocIds).map((id) =>
        deleteDoc(doc(db, 'notifications', id)).catch(() => {})
      )
    );
  }

  /**
   * Send a friend request from sender to receiver.
   * Uses a deterministic pair ID and idempotent notification ID so duplicates can never occur.
   */
  public async sendFriendRequest(
    sender: { id: string; displayName: string; photoURL?: string; username?: string; email?: string },
    receiver: { id: string; displayName: string; photoURL?: string; username?: string; email?: string }
  ): Promise<boolean> {
    if (!sender.id || !receiver.id || sender.id === receiver.id) return false;

    const senderHints = this.resolveIdentityHints(sender.id);
    const receiverHints = this.resolveIdentityHints(receiver.id);
    const resolvedSenderEmail = (sender.email || senderHints.email || '').trim().toLowerCase();
    const resolvedReceiverEmail = (receiver.email || receiverHints.email || '').trim().toLowerCase();

    if (resolvedSenderEmail && resolvedReceiverEmail && resolvedSenderEmail === resolvedReceiverEmail) {
      return false;
    }

    const existing = this.findRelationship(sender.id, receiver.id);

    // If already friends, no need to send again
    if (existing?.status === 'friends') return true;

    // If receiver had already requested sender, auto-accept as mutual friend!
    if (existing?.status === 'pending') {
      const existingSender = this.getSenderParty(existing);
      if (this.matchesParty(receiver.id, existingSender.id, existingSender.details)) {
        return this.acceptFriendRequest(sender.id, receiver.id);
      }
      // Already pending from this sender — fall through to idempotently ensure Firestore has both doc & notification
      if (!this.matchesParty(sender.id, existingSender.id, existingSender.details)) {
        return false;
      }
    }

    const relId = existing?.id || makeRelId(sender.id, receiver.id);
    const pairKey = this.buildCanonicalPairKey(
      { id: sender.id, email: resolvedSenderEmail },
      { id: receiver.id, email: resolvedReceiverEmail }
    );
    const nowIso = new Date().toISOString();

    const updatedRel: FriendRelationship = stripUndefined({
      id: relId,
      userA: sender.id,
      userB: receiver.id,
      status: 'pending',
      requestedBy: sender.id,
      senderDetails: {
        id: sender.id,
        displayName: sender.displayName || 'Mwanachama wa Zenia',
        photoURL: sender.photoURL || '',
        username: sender.username || senderHints.username || '',
        email: resolvedSenderEmail || '',
      },
      receiverDetails: {
        id: receiver.id,
        displayName: receiver.displayName || 'Mwanachama wa Zenia',
        photoURL: receiver.photoURL || '',
        username: receiver.username || receiverHints.username || '',
        email: resolvedReceiverEmail || '',
      },
      createdAt: existing?.createdAt || nowIso,
      updatedAt: nowIso,
    });

    const previousRel = this.relationships[relId];
    // Instant local UI state update
    this.relationships[relId] = updatedRel;
    this.saveToStorage(this.relationships);
    this.notifyListeners();

    // Write to Firestore in real time (no undefined values anywhere!)
    try {
      await setDoc(doc(db, 'friendships', relId), updatedRel);

      // Deterministic notification ID guarantees at most ONE request notification per pair
      const notifId = `notif_freq_${sanitizeDocId(pairKey)}`;
      await setDoc(
        doc(db, 'notifications', notifId),
        stripUndefined({
          id: notifId,
          userId: receiver.id,
          recipientEmail: resolvedReceiverEmail || '',
          senderId: sender.id,
          senderEmail: resolvedSenderEmail || '',
          title: 'Ombi Jipya la Urafiki',
          message: `${sender.displayName} (@${sender.username || 'user'}) amekutumia ombi la urafiki kwenye Zenia.`,
          type: 'follow',
          read: false,
          avatar: sender.photoURL || '',
          data: {
            senderId: sender.id,
            senderEmail: resolvedSenderEmail || '',
            friendshipId: relId,
            kind: 'friend_request',
          },
          createdAt: nowIso,
        })
      );
      return true;
    } catch (err) {
      console.error('Firestore write error in sendFriendRequest:', err);
      // Roll back optimistic local state so UI never pretends a failed write succeeded
      if (previousRel) {
        this.relationships[relId] = previousRel;
      } else {
        delete this.relationships[relId];
      }
      this.saveToStorage(this.relationships);
      this.notifyListeners();
      return false;
    }
  }

  /**
   * Accept an incoming friend request.
   * Syncs to Cloud Firestore, deletes the pending request notification, and notifies the requester once.
   */
  public async acceptFriendRequest(
    currentUserId: string,
    targetUserId: string,
    options?: { friendshipId?: string; senderEmail?: string; notificationId?: string }
  ): Promise<boolean> {
    const targetLookupId = targetUserId || options?.senderEmail || '';
    const allMatches = this.findAllRelationships(currentUserId, targetLookupId);
    if (options?.friendshipId && this.relationships[options.friendshipId]) {
      const explicitDoc = this.relationships[options.friendshipId];
      if (!allMatches.some((m) => m.id === explicitDoc.id)) {
        allMatches.unshift(explicitDoc);
      }
    }

    let existing: FriendRelationship | null =
      (options?.friendshipId ? allMatches.find((r) => r.id === options.friendshipId) : undefined) ||
      allMatches.find((r) => r.status === 'pending') ||
      allMatches[0] ||
      null;

    if (!existing) {
      const pending = this.getPendingRequestsReceived(currentUserId);
      existing =
        pending.find((p) => {
          const sender = this.getSenderParty(p);
          return (
            this.matchesParty(targetLookupId, sender.id, sender.details) ||
            Boolean(
              options?.senderEmail &&
                sender.details?.email?.toLowerCase() === options.senderEmail.toLowerCase()
            )
          );
        }) || null;
    }

    const relId = options?.friendshipId || existing?.id || makeRelId(currentUserId, targetLookupId);
    const nowIso = new Date().toISOString();
    const accepterHints = this.resolveIdentityHints(currentUserId);
    const targetHints = this.resolveIdentityHints(targetLookupId);

    const updatedRel: FriendRelationship = {
      ...(existing || {
        id: relId,
        userA: targetLookupId,
        userB: currentUserId,
        requestedBy: targetLookupId,
        createdAt: nowIso,
      }),
      id: relId,
      status: 'friends',
      updatedAt: nowIso,
    };

    // Update locally & drop duplicate stale records for the same pair
    allMatches.forEach((m) => {
      if (m.id !== relId) {
        delete this.relationships[m.id];
      }
    });
    this.relationships[relId] = updatedRel;
    this.saveToStorage(this.relationships);
    this.notifyListeners();

    try {
      await setDoc(doc(db, 'friendships', relId), stripUndefined(updatedRel), { merge: true });

      // Remove any duplicate older friendship docs for the same pair
      await Promise.all(
        allMatches
          .filter((m) => m.id !== relId)
          .map((m) => deleteDoc(doc(db, 'friendships', m.id)).catch(() => {}))
      );

      const sender = existing ? this.getSenderParty(existing) : { id: targetLookupId, details: undefined };
      const requesterId = sender.id || targetLookupId;
      const requesterEmail = (
        sender.details?.email ||
        options?.senderEmail ||
        targetHints.email ||
        ''
      )
        .trim()
        .toLowerCase();
      const accepterEmail = (accepterHints.email || '').trim().toLowerCase();
      const accepterName =
        (this.currentIdentity && this.matchesParty(currentUserId, this.currentIdentity.id, this.currentIdentity)
          ? this.currentIdentity.displayName
          : '') || 'Mwanachama wa Zenia';

      const pairKey = this.buildCanonicalPairKey(
        { id: requesterId, email: requesterEmail },
        { id: currentUserId, email: accepterEmail }
      );

      // Clear the old pending request notification(s)
      await this.deleteRequestNotifications([pairKey, relId, ...allMatches.map((m) => m.id)], {
        notificationId: options?.notificationId,
        senderId: requesterId,
        senderEmail: requesterEmail,
        receiverId: currentUserId,
        receiverEmail: accepterEmail,
      });

      // Idempotent accepted notification for the original requester only
      const notifId = `notif_facc_${sanitizeDocId(pairKey)}`;
      await setDoc(doc(db, 'notifications', notifId), {
        id: notifId,
        userId: requesterId,
        recipientEmail: requesterEmail || '',
        senderId: currentUserId,
        senderEmail: accepterEmail || '',
        title: 'Ombi la Urafiki Limekubaliwa',
        message: `${accepterName} amekubali ombi lako la urafiki. Sasa mnaweza kuchati na kupigiana simu.`,
        type: 'follow',
        read: false,
        data: {
          senderId: currentUserId,
          senderEmail: accepterEmail || '',
          friendshipId: relId,
          kind: 'friend_accepted',
        },
        createdAt: nowIso,
      });
      return true;
    } catch (err) {
      console.error('Firestore write error in acceptFriendRequest:', err);
      return false;
    }
  }

  /**
   * Decline an incoming friend request
   */
  public async declineFriendRequest(
    currentUserId: string,
    targetUserId: string,
    options?: { friendshipId?: string; senderEmail?: string; notificationId?: string }
  ): Promise<boolean> {
    const targetLookupId = targetUserId || options?.senderEmail || '';
    const allMatches = this.findAllRelationships(currentUserId, targetLookupId);
    if (options?.friendshipId && this.relationships[options.friendshipId]) {
      const explicitDoc = this.relationships[options.friendshipId];
      if (!allMatches.some((m) => m.id === explicitDoc.id)) {
        allMatches.unshift(explicitDoc);
      }
    }

    let existing: FriendRelationship | null =
      (options?.friendshipId ? allMatches.find((r) => r.id === options.friendshipId) : undefined) ||
      allMatches.find((r) => r.status === 'pending') ||
      allMatches[0] ||
      null;

    if (!existing) {
      const pending = this.getPendingRequestsReceived(currentUserId);
      existing =
        pending.find((p) => {
          const sender = this.getSenderParty(p);
          return (
            this.matchesParty(targetLookupId, sender.id, sender.details) ||
            Boolean(
              options?.senderEmail &&
                sender.details?.email?.toLowerCase() === options.senderEmail.toLowerCase()
            )
          );
        }) || null;
    }

    const relId = options?.friendshipId || existing?.id || makeRelId(currentUserId, targetLookupId);
    const nowIso = new Date().toISOString();
    const accepterHints = this.resolveIdentityHints(currentUserId);
    const targetHints = this.resolveIdentityHints(targetLookupId);
    const sender = existing ? this.getSenderParty(existing) : { id: targetLookupId, details: undefined };
    const requesterId = sender.id || targetLookupId;
    const requesterEmail = (
      sender.details?.email ||
      options?.senderEmail ||
      targetHints.email ||
      ''
    )
      .trim()
      .toLowerCase();
    const receiverEmail = (accepterHints.email || '').trim().toLowerCase();

    if (this.relationships[relId]) {
      this.relationships[relId] = {
        ...this.relationships[relId],
        status: 'declined',
        updatedAt: nowIso,
      };
    }
    allMatches.forEach((m) => {
      if (m.id !== relId) delete this.relationships[m.id];
    });
    this.saveToStorage(this.relationships);
    this.notifyListeners();

    try {
      await setDoc(
        doc(db, 'friendships', relId),
        {
          id: relId,
          status: 'declined',
          updatedAt: nowIso,
        },
        { merge: true }
      );
      await Promise.all(
        allMatches
          .filter((m) => m.id !== relId)
          .map((m) => deleteDoc(doc(db, 'friendships', m.id)).catch(() => {}))
      );

      const pairKey = this.buildCanonicalPairKey(
        { id: requesterId, email: requesterEmail },
        { id: currentUserId, email: receiverEmail }
      );
      await this.deleteRequestNotifications([pairKey, relId, ...allMatches.map((m) => m.id)], {
        notificationId: options?.notificationId,
        senderId: requesterId,
        senderEmail: requesterEmail,
        receiverId: currentUserId,
        receiverEmail,
      });
      return true;
    } catch (err) {
      console.error('Firestore write error in declineFriendRequest:', err);
      return false;
    }
  }

  /**
   * Cancel a pending sent friend request
   */
  public async cancelFriendRequest(currentUserId: string, targetUserId: string): Promise<boolean> {
    const allMatches = this.findAllRelationships(currentUserId, targetUserId);
    const relIdsToDelete = Array.from(
      new Set([makeRelId(currentUserId, targetUserId), ...allMatches.map((m) => m.id)])
    );

    relIdsToDelete.forEach((id) => {
      if (this.relationships[id]) delete this.relationships[id];
    });
    this.saveToStorage(this.relationships);
    this.notifyListeners();

    try {
      await Promise.all(
        relIdsToDelete.map((id) => deleteDoc(doc(db, 'friendships', id)).catch(() => {}))
      );
      const senderHints = this.resolveIdentityHints(currentUserId);
      const receiverHints = this.resolveIdentityHints(targetUserId);
      const pairKey = this.buildCanonicalPairKey(
        { id: currentUserId, email: senderHints.email },
        { id: targetUserId, email: receiverHints.email }
      );
      await this.deleteRequestNotifications([pairKey, ...relIdsToDelete], {
        senderId: currentUserId,
        senderEmail: senderHints.email,
        receiverId: targetUserId,
        receiverEmail: receiverHints.email,
      });
      return true;
    } catch (err) {
      console.error('Firestore delete error in cancelFriendRequest:', err);
      return false;
    }
  }

  /**
   * Remove friend (Unfriend)
   */
  public async unfriend(currentUserId: string, targetUserId: string): Promise<boolean> {
    const allMatches = this.findAllRelationships(currentUserId, targetUserId);
    const relIdsToDelete = Array.from(
      new Set([makeRelId(currentUserId, targetUserId), ...allMatches.map((m) => m.id)])
    );

    relIdsToDelete.forEach((id) => {
      if (this.relationships[id]) delete this.relationships[id];
    });
    this.saveToStorage(this.relationships);
    this.notifyListeners();

    try {
      await Promise.all(
        relIdsToDelete.map((id) => deleteDoc(doc(db, 'friendships', id)).catch(() => {}))
      );
    } catch (err) {
      console.warn('Firestore delete warning in unfriend:', err);
    }

    return true;
  }

  /**
   * Get list of friend user IDs for a given user
   */
  public getFriendsList(userId: string): string[] {
    return this.getConfirmedFriendships(userId).map((f) => f.friendId);
  }

  /**
   * Get all active relationships dictionary
   */
  public getAllRelationships(): Record<string, FriendRelationship> {
    return { ...this.relationships };
  }

  /**
   * Get all confirmed friend relationships for a given user with their rich details (deduplicated)
   */
  public getConfirmedFriendships(userId: string): Array<{
    friendId: string;
    details?: { id?: string; displayName?: string; photoURL?: string; username?: string; email?: string };
    relationship: FriendRelationship;
  }> {
    if (!userId || userId === 'guest') return [];
    const results: Array<{
      friendId: string;
      details?: { id?: string; displayName?: string; photoURL?: string; username?: string; email?: string };
      relationship: FriendRelationship;
    }> = [];
    const seenKeys = new Set<string>();

    Object.values(this.relationships)
      .filter((rel) => rel.status === 'friends')
      .sort((a, b) => getRelTimestamp(b) - getRelTimestamp(a))
      .forEach((rel) => {
        const sender = this.getSenderParty(rel);
        const receiver = this.getReceiverParty(rel);

        const isSender = this.matchesParty(userId, sender.id, sender.details);
        const isReceiver = this.matchesParty(userId, receiver.id, receiver.details);
        if (!isSender && !isReceiver) return;

        const friendId = isSender ? receiver.id : sender.id;
        const details = isSender ? receiver.details : sender.details;
        if (!friendId || userService.isIdentifierDeleted(friendId)) return;

        const dedupKey = (details?.email || this.resolveIdentityHints(friendId).email || friendId).toLowerCase();
        if (seenKeys.has(dedupKey)) return;
        seenKeys.add(dedupKey);

        results.push({ friendId, details, relationship: rel });
      });

    return results;
  }

  /**
   * Get number of friends
   */
  public getFriendsCount(userId: string): number {
    return this.getFriendsList(userId).length;
  }

  /**
   * Get all pending received requests for a user (strictly excluding requests sent by this user, deduplicated per sender)
   */
  public getPendingRequestsReceived(userId: string): FriendRelationship[] {
    if (!userId || userId === 'guest') return [];
    const seenSenders = new Set<string>();

    return Object.values(this.relationships)
      .filter((rel) => rel.status === 'pending')
      .sort((a, b) => getRelTimestamp(b) - getRelTimestamp(a))
      .filter((rel) => {
        const sender = this.getSenderParty(rel);
        const receiver = this.getReceiverParty(rel);

        // If requested by this user, it is NOT a received request
        if (this.matchesParty(userId, sender.id, sender.details)) {
          return false;
        }

        // Must genuinely target this user
        if (!this.matchesParty(userId, receiver.id, receiver.details)) {
          return false;
        }

        if (userService.isIdentifierDeleted(sender.id)) return false;

        const senderKey = (sender.details?.email || this.resolveIdentityHints(sender.id).email || sender.id).toLowerCase();
        if (seenSenders.has(senderKey)) return false;
        seenSenders.add(senderKey);
        return true;
      });
  }

  /**
   * Get all pending sent requests by a user (deduplicated per receiver)
   */
  public getPendingRequestsSent(userId: string): FriendRelationship[] {
    if (!userId || userId === 'guest') return [];
    const seenReceivers = new Set<string>();

    return Object.values(this.relationships)
      .filter((rel) => rel.status === 'pending')
      .sort((a, b) => getRelTimestamp(b) - getRelTimestamp(a))
      .filter((rel) => {
        const sender = this.getSenderParty(rel);
        const receiver = this.getReceiverParty(rel);

        if (!this.matchesParty(userId, sender.id, sender.details)) {
          return false;
        }

        if (userService.isIdentifierDeleted(receiver.id)) return false;

        const receiverKey = (receiver.details?.email || this.resolveIdentityHints(receiver.id).email || receiver.id).toLowerCase();
        if (seenReceivers.has(receiverKey)) return false;
        seenReceivers.add(receiverKey);
        return true;
      });
  }
}

export const friendshipService = new FriendshipServiceImpl();
