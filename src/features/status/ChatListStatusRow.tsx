import React, { useState, useRef } from 'react';
import {
  Plus,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  Flame,
  ShoppingBag,
  BarChart2,
  Calendar,
  Utensils,
  Shapes,
  Lock,
} from 'lucide-react';
import { StatusItem, UserProfile, AvatarShapeStyle } from '../../types';
import { StatusStoryViewerModal } from './StatusStoryViewerModal';
import { DynamicAvatar } from '../../components/DynamicAvatar';
import { AvatarStyleSelectorModal } from '../../components/AvatarStyleSelectorModal';
import { Palette, Layers } from 'lucide-react';
import { friendshipService } from '../../services/user/friendshipService';
import { businessStatusService } from '../../services/status/businessStatusService';
import { isDemoModeActive } from '../../services/user/userDirectoryService';
import {
  AVATAR_STYLES_LIST,
  getStoredAvatarStyle,
  setStoredAvatarStyle,
} from '../profile/avatarStyles';

interface ChatListStatusRowProps {
  currentUser: UserProfile | null;
  onOpenCreateStatus: () => void;
  onSendStatusReply?: (status: StatusItem, replyText: string) => void;
  customStatuses?: StatusItem[];
  onStartChatWithBusiness?: (
    businessId: string,
    businessName: string,
    initialMessage?: string,
    avatar?: string
  ) => void;
}

export const INITIAL_CHAT_STATUSES: StatusItem[] = [];

export const ChatListStatusRow: React.FC<ChatListStatusRowProps> = ({
  currentUser,
  onOpenCreateStatus,
  onSendStatusReply,
  customStatuses = [],
  onStartChatWithBusiness,
}) => {
  const allStatuses = customStatuses;
  const scrollRef = useRef<HTMLDivElement>(null);
  const [isStyleModalOpen, setIsStyleModalOpen] = useState(false);
  const [currentAvatarStyle, setCurrentAvatarStyle] = useState<AvatarShapeStyle>(() =>
    getStoredAvatarStyle()
  );

  React.useEffect(() => {
    const handleStyleChange = (e: Event) => {
      const customEvent = e as CustomEvent<{ style: AvatarShapeStyle }>;
      if (customEvent.detail?.style) {
        setCurrentAvatarStyle(customEvent.detail.style);
      }
    };
    window.addEventListener('zenia_avatar_style_changed', handleStyleChange);
    return () => {
      window.removeEventListener('zenia_avatar_style_changed', handleStyleChange);
    };
  }, []);

  const [friendshipTick, setFriendshipTick] = useState(0);
  React.useEffect(() => {
    const unsubFriendship = friendshipService.subscribe(() => setFriendshipTick((t) => t + 1));
    const unsubBusiness = businessStatusService.subscribe(() => setFriendshipTick((t) => t + 1));
    return () => {
      unsubFriendship();
      unsubBusiness();
    };
  }, []);

  const currentUid = currentUser?.id || 'current_user_id';

  // Core rule:
  // "Kurasa zilizothibitishwa za kibiashara yani nataka mtu alipie ili waone watuwote Status yake
  // kama hajalipia admin haja komfemu basi Status yake waone marafikizaketu"
  const canViewStatus = (st: StatusItem) => {
    if (!st) return false;
    // 1. Current user's own status
    if (
      st.authorId === currentUid ||
      st.authorId === currentUser?.username ||
      (st.authorUsername && st.authorUsername === currentUser?.username)
    ) {
      return true;
    }
    // 2. Confirmed mutual friends can always see their friends' status
    if (friendshipService.areFriends(currentUid, st.authorId)) {
      return true;
    }
    // 3. For non-friends: ONLY visible if paid AND admin has confirmed ("komfemu")!
    return businessStatusService.isStatusApprovedForPublic(st);
  };

  // Only allowed statuses are kept
  const visibleStatuses = React.useMemo(() => {
    return allStatuses.filter((st) => canViewStatus(st));
  }, [allStatuses, currentUid, currentUser?.username, friendshipTick]);

  // Group stories by author to support multi-story status accounts (excluding current user who has Hali Yangu slot)
  const groupedAuthors = React.useMemo(() => {
    const map = new Map<
      string,
      {
        authorId: string;
        authorName: string;
        authorUsername: string;
        authorPhoto: string;
        type: string;
        stories: StatusItem[];
        firstIndex: number;
      }
    >();

    visibleStatuses.forEach((st, idx) => {
      // Exclude current user from contact avatar circles (has "Hali Yangu" slot)
      if (st.authorId === currentUid || st.authorUsername === currentUser?.username) {
        return;
      }
      const key = st.authorId || st.authorUsername || st.authorName;
      if (!map.has(key)) {
        map.set(key, {
          authorId: st.authorId,
          authorName: st.authorName,
          authorUsername: st.authorUsername || '',
          authorPhoto: st.authorPhoto || '',
          type: st.type,
          stories: [st],
          firstIndex: idx,
        });
      } else {
        map.get(key)!.stories.push(st);
      }
    });

    return Array.from(map.values());
  }, [visibleStatuses, currentUid, currentUser?.username]);

  // Check if current user has any status posted
  const myStories = visibleStatuses.filter(
    (s) => s.authorId === currentUid || s.authorUsername === currentUser?.username
  );
  const myFirstIndex = visibleStatuses.findIndex(
    (s) => s.authorId === currentUid || s.authorUsername === currentUser?.username
  );

  const [viewerState, setViewerState] = useState<{
    isOpen: boolean;
    initialIndex: number;
  }>({
    isOpen: false,
    initialIndex: 0,
  });

  const handleCloseViewer = React.useCallback(() => {
    setViewerState((prev) => ({ ...prev, isOpen: false }));
  }, []);

  const handleScroll = (direction: 'left' | 'right') => {
    if (scrollRef.current) {
      const scrollAmount = direction === 'left' ? -220 : 220;
      scrollRef.current.scrollBy({ left: scrollAmount, behavior: 'smooth' });
    }
  };

  return (
    <div className="py-2 px-3.5 border-b border-white/[0.06] select-none bg-[#080B12]">
      {/* Stories / Status Carousel with smooth touch scrolling */}
      <div className="relative group/carousel">
        {/* Left Scroll Arrow (Desktop only) */}
        {groupedAuthors.length > 0 && (
          <button
            type="button"
            onClick={() => handleScroll('left')}
            className="hidden md:flex absolute -left-2 top-1/2 -translate-y-1/2 z-20 w-7 h-7 rounded-full bg-[#0F1420] hover:bg-[#151B2B] text-white items-center justify-center border border-white/10 shadow-md opacity-0 group-hover/carousel:opacity-100 transition-opacity"
            aria-label="Sogeza kushoto"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
        )}

        {/* Right Scroll Arrow (Desktop only) */}
        {groupedAuthors.length > 0 && (
          <button
            type="button"
            onClick={() => handleScroll('right')}
            className="hidden md:flex absolute -right-2 top-1/2 -translate-y-1/2 z-20 w-7 h-7 rounded-full bg-[#0F1420] hover:bg-[#151B2B] text-white items-center justify-center border border-white/10 shadow-md opacity-0 group-hover/carousel:opacity-100 transition-opacity"
            aria-label="Sogeza kulia"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        )}

        {/* Stories Row */}
        <div
          ref={scrollRef}
          className="flex items-center gap-3 overflow-x-auto no-scrollbar scroll-smooth overscroll-x-contain"
          style={{ WebkitOverflowScrolling: 'touch' }}
        >
          {/* 1. MY STORY AVATAR (Always visible as the circular Status spot) */}
          <div className="flex flex-col items-center gap-1 shrink-0 group">
            <div className="relative">
              <button
                type="button"
                onClick={
                  myStories.length > 0
                    ? () => setViewerState({ isOpen: true, initialIndex: myFirstIndex >= 0 ? myFirstIndex : 0 })
                    : onOpenCreateStatus
                }
                className="focus:outline-none block active:scale-95 transition-transform"
                title={myStories.length > 0 ? 'Tazama Hali Yangu' : 'Weka Hali Mpya'}
              >
                <DynamicAvatar
                  src={currentUser?.photoURL || undefined}
                  fallbackText={
                    currentUser && currentUser.id !== 'guest' && currentUser.id !== 'guest_user'
                      ? currentUser.displayName || ''
                      : ''
                  }
                  alt={currentUser?.displayName || 'Hali Yangu'}
                  size="story"
                  styleVariant={myStories[0]?.avatarStyle || currentUser?.avatarStyle}
                  hasStory={myStories.length > 0}
                  storyCount={myStories.length > 0 ? myStories.length : 1}
                  showStoryBadge={myStories.length > 1}
                  ringGradient="from-cyan-400 via-cyan-500 to-blue-500"
                />
              </button>

              <button
                type="button"
                onClick={onOpenCreateStatus}
                className="absolute -bottom-0.5 -right-0.5 w-[18px] h-[18px] rounded-full bg-cyan-500 hover:bg-cyan-400 text-slate-950 flex items-center justify-center ring-2 ring-[#080B12] transition-colors z-30"
                title="Weka Hali Mpya"
                aria-label="Weka Hali Mpya"
              >
                <Plus className="w-3 h-3 stroke-[3]" />
              </button>
            </div>

            <button
              type="button"
              onClick={
                myStories.length > 0
                  ? () => setViewerState({ isOpen: true, initialIndex: myFirstIndex >= 0 ? myFirstIndex : 0 })
                  : onOpenCreateStatus
              }
              className="text-[10.5px] font-medium text-slate-300 group-hover:text-white transition-colors truncate max-w-[60px] text-center leading-none"
            >
              Hali Yangu
            </button>
          </div>

          {/* 2. CONTACT / COMMUNITY STORY AVATARS OR COMPACT STATUS PROMPT */}
          {groupedAuthors.length === 0 ? (
            <button
              type="button"
              onClick={onOpenCreateStatus}
              className="flex-1 min-w-0 flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl bg-[#0F1420] hover:bg-[#151B2B] border border-white/[0.07] hover:border-cyan-500/35 text-left transition-colors active:scale-[0.99]"
            >
              <div className="min-w-0">
                <p className="text-[12.5px] font-semibold text-white truncate leading-tight">
                  {myStories.length > 0
                    ? `Hali ${myStories.length} hewani`
                    : 'Hali ya saa 24'}
                </p>
                <p className="text-[11px] text-slate-400 truncate leading-tight mt-0.5">
                  {myStories.length > 0
                    ? 'Ongeza picha au ujumbe'
                    : 'Picha, video au ujumbe'}
                </p>
              </div>
              <span className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cyan-500/15 text-cyan-300 text-[11px] font-semibold whitespace-nowrap">
                <Plus className="w-3 h-3 stroke-[2.5]" />
                Weka
              </span>
            </button>
          ) : (
            groupedAuthors.map((group) => {
              const firstName = group.authorName.split(' ')[0];
              const isMulti = group.stories.length > 1;
              const groupShape = group.stories[0]?.avatarStyle;

              return (
                <button
                  key={group.authorId}
                  type="button"
                  onClick={() => setViewerState({ isOpen: true, initialIndex: group.firstIndex })}
                  className="flex flex-col items-center gap-1.5 shrink-0 group focus:outline-none active:scale-95 transition-transform"
                  title={`Tazama ${group.authorName}`}
                >
                  <DynamicAvatar
                    src={group.authorPhoto}
                    fallbackText={group.authorName}
                    alt={group.authorName}
                    size="story"
                    styleVariant={groupShape}
                    hasStory={true}
                    storyCount={group.stories.length}
                    showStoryBadge={isMulti}
                    ringGradient="from-cyan-400 via-blue-500 to-cyan-500"
                  />

                  <span className="text-[11px] font-medium text-slate-300 group-hover:text-white transition-colors truncate max-w-[68px] text-center leading-tight">
                    {firstName}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Avatar Style Chooser Modal */}
      {isStyleModalOpen && (
        <AvatarStyleSelectorModal
          isOpen={isStyleModalOpen}
          onClose={() => setIsStyleModalOpen(false)}
          currentUser={currentUser}
        />
      )}

      {/* Full-Screen Story Viewer Modal */}
      {viewerState.isOpen && (
        <StatusStoryViewerModal
          isOpen={viewerState.isOpen}
          statuses={visibleStatuses}
          initialIndex={viewerState.initialIndex}
          onClose={handleCloseViewer}
          onReply={onSendStatusReply}
          onStartChatWithBusiness={onStartChatWithBusiness}
        />
      )}
    </div>
  );
};
