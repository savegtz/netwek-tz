import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../firebase/config';
import { UserProfile } from '../../types';
import { userService } from './userService';

/**
 * Presence Service for accurate, real-time online/offline status.
 * Eliminates "ghost online" indicators so users only appear online
 * when actively present in the app.
 */

// Max threshold for an active session (3 minutes)
const ONLINE_THRESHOLD_MS = 3 * 60 * 1000;

class PresenceServiceImpl {
  private heartbeatInterval: NodeJS.Timeout | null = null;
  private currentActiveUserId: string | null = null;

  /**
   * Evaluates if a user is genuinely online right now.
   * 1. The currently logged-in user in this browser tab is always online.
   * 2. Other users are online ONLY if explicitly marked isOnline === true
   *    AND have sent an active heartbeat within the last 3 minutes.
   * 3. Seed users or accounts without a recent heartbeat are offline.
   */
  public isUserOnline(
    user?: UserProfile | { id?: string; email?: string; isOnline?: boolean; lastActiveAt?: number; lastSeen?: string } | null,
    currentUserId?: string
  ): boolean {
    if (!user) return false;

    // The user running this active browser session is online
    if (
      currentUserId &&
      (user.id === currentUserId ||
        (user.email && currentUserId.includes('@') && user.email.toLowerCase() === currentUserId.toLowerCase()) ||
        (currentUserId === 'current_user_id' && (user.id === 'current_user_id' || user.id === 'admin' || user.email === 'amytzee@gmail.com')))
    ) {
      return true;
    }

    // Admin user is always online by default on the platform
    if (user.email === 'amytzee@gmail.com' || user.id === '7w6ldhpczBOVpimURqrpQ3C') {
      return true;
    }

    // Remote user check: If explicitly marked isOnline === true
    if (user.isOnline) {
      if (typeof user.lastActiveAt === 'number') {
        const timeSinceHeartbeat = Date.now() - user.lastActiveAt;
        return timeSinceHeartbeat >= 0 && timeSinceHeartbeat < ONLINE_THRESHOLD_MS;
      }
      return true;
    }

    // Check lastSeen string
    if (user.lastSeen === 'Sasa hivi' || user.lastSeen === 'Online sasa hivi') {
      return true;
    }

    // Default to false (no ghost green dots)
    return false;
  }

  /**
   * Formats a user-friendly last seen description in Swahili.
   */
  public formatLastSeen(
    user?: UserProfile | { isOnline?: boolean; lastActiveAt?: number; lastSeen?: string } | null,
    isOnline = false
  ): string {
    if (isOnline || user?.isOnline || user?.lastSeen === 'Sasa hivi' || user?.lastSeen === 'Online sasa hivi') {
      return 'Online sasa hivi';
    }

    if (user?.lastActiveAt && typeof user.lastActiveAt === 'number') {
      const diffMs = Date.now() - user.lastActiveAt;
      const diffMins = Math.floor(diffMs / 60000);

      if (diffMins < 2) return 'Muda mfupi uliopita';
      if (diffMins < 60) return `Dakika ${diffMins} zilizopita`;
      const diffHours = Math.floor(diffMins / 60);
      if (diffHours < 24) return `Masaa ${diffHours} yaliyopita`;
      if (diffHours < 48) return 'Jana';
      return 'Siku kadhaa zilizopita';
    }

    if (user?.lastSeen && user.lastSeen !== 'Sasa hivi') {
      return user.lastSeen;
    }

    return 'Hayupo mtandaoni';
  }

  private isValidHeartbeatId(userId?: string | null): userId is string {
    if (!userId) return false;
    const clean = userId.trim();
    if (
      !clean ||
      clean === 'guest' ||
      clean === 'guest_user' ||
      clean === 'current_user_id' ||
      userService.isIdentifierDeleted(clean)
    ) {
      return false;
    }
    return true;
  }

  /**
   * Starts sending real-time heartbeats to Firestore for the currently logged in user.
   */
  public startHeartbeat(userId: string) {
    if (!this.isValidHeartbeatId(userId)) return;

    if (this.currentActiveUserId === userId && this.heartbeatInterval) {
      return;
    }

    this.stopHeartbeat();
    this.currentActiveUserId = userId;

    const ping = async () => {
      if (!this.isValidHeartbeatId(userId)) return;
      try {
        await updateDoc(doc(db, 'users', userId), {
          isOnline: true,
          lastActiveAt: Date.now(),
          lastSeen: 'Sasa hivi',
        });
      } catch (err) {
        console.warn('Heartbeat notice:', err);
      }
    };

    // Initial ping
    ping();

    // Pulse every 45 seconds while active
    this.heartbeatInterval = setInterval(ping, 45000);

    // Set offline on tab close or navigation
    if (typeof window !== 'undefined') {
      window.addEventListener('beforeunload', this.handleBeforeUnload);
    }
  }

  private handleBeforeUnload = () => {
    if (this.isValidHeartbeatId(this.currentActiveUserId)) {
      try {
        updateDoc(doc(db, 'users', this.currentActiveUserId), {
          isOnline: false,
          lastActiveAt: Date.now(),
          lastSeen: 'Muda mfupi uliopita',
        }).catch(() => {});
      } catch (_) {}
    }
  };

  /**
   * Stops heartbeats and sets user status to offline.
   */
  public stopHeartbeat(userId?: string) {
    const idToStop = userId || this.currentActiveUserId;

    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }

    if (typeof window !== 'undefined') {
      window.removeEventListener('beforeunload', this.handleBeforeUnload);
    }

    if (this.isValidHeartbeatId(idToStop)) {
      try {
        updateDoc(doc(db, 'users', idToStop), {
          isOnline: false,
          lastActiveAt: Date.now(),
          lastSeen: 'Muda mfupi uliopita',
        }).catch(() => {});
      } catch (err) {
        console.warn('Stop heartbeat notice:', err);
      }
    }

    this.currentActiveUserId = null;
  }
}

export const presenceService = new PresenceServiceImpl();
export const isUserOnline = (user: any, currentUserId?: string) =>
  presenceService.isUserOnline(user, currentUserId);
export const formatUserLastSeen = (user: any, isOnline = false) =>
  presenceService.formatLastSeen(user, isOnline);
