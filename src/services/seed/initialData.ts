import {
  UserProfile,
  Conversation,
  ChatMessage,
  StatusItem,
  ProductItem,
  EventItem,
  JobItem,
  CommunityItem,
  WalletTransaction,
  NotificationItem,
} from '../../types';

export const INITIAL_USER: UserProfile = {
  id: '7w6ldhpczBOVpimURqrpQ3C',
  email: 'amytzee@gmail.com',
  displayName: 'Amytzee (Admin)',
  username: 'amytzee',
  bio: 'Msimamizi Mkuu (Super Admin) wa Zenia Network 🛡️👑',
  accountType: 'creator',
  verified: true,
  role: 'superadmin',
  walletBalance: 500000,
  followersCount: 0,
  followingCount: 0,
  postsCount: 0,
  isOnline: true,
  lastSeen: 'Sasa hivi',
};

export const INITIAL_CONVERSATIONS: Conversation[] = [];
export const INITIAL_MESSAGES_CONV2: ChatMessage[] = [];
export const INITIAL_STATUSES: StatusItem[] = [];
export const INITIAL_PRODUCTS: ProductItem[] = [];
export const INITIAL_EVENTS: EventItem[] = [];
export const INITIAL_JOBS: JobItem[] = [];
export const INITIAL_COMMUNITIES: CommunityItem[] = [];
export const INITIAL_TRANSACTIONS: WalletTransaction[] = [];
export const INITIAL_NOTIFICATIONS: NotificationItem[] = [];
