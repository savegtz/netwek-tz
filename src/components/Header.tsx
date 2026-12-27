import React, { useState, useRef, useEffect } from 'react';
import {
  Bell,
  Sparkles,
  ChevronLeft,
  Sun,
  Moon,
  LogIn,
  User,
  Wallet,
  Music,
  Shield,
  Compass,
} from 'lucide-react';
import { UserProfile, isUserAdmin } from '../types';
import { SafeImage } from './SafeImage';
import { useTheme } from '../context/ThemeContext';
import { useMusicPlayer } from '../context/MusicPlayerContext';

interface HeaderProps {
  currentUser: UserProfile | null;
  activeTab: string;
  onSelectTab: (tab: string) => void;
  onOpenNotifications: () => void;
  onOpenAI: () => void;
  onOpenAuth: () => void;
  onOpenAdmin: () => void;
  unreadNotificationsCount: number;
  onOpenOnboarding?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentUser,
  activeTab,
  onSelectTab,
  onOpenNotifications,
  onOpenAI,
  onOpenAuth,
  onOpenAdmin,
  unreadNotificationsCount,
  onOpenOnboarding,
}) => {
  const { isDark, toggleTheme } = useTheme();
  const { openPlayer } = useMusicPlayer();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsMenuOpen(false);
      }
    };
    if (isMenuOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isMenuOpen]);

  const mainTabs = [
    { id: 'chats', label: 'Mazungumzo' },
    { id: 'community', label: 'Vikundi' },
    { id: 'discover', label: 'Gundua' },
    { id: 'shop', label: 'Soko' },
    { id: 'profile', label: 'Wasifu' },
  ];

  const isSubService = ['events', 'jobs', 'transport', 'wallet'].includes(activeTab);

  const getTabTitle = (tab: string) => {
    switch (tab) {
      case 'events':
        return 'Matukio';
      case 'jobs':
        return 'Kazi';
      case 'transport':
        return 'Usafiri';
      case 'wallet':
        return 'Pochi';
      default:
        return 'Zenia';
    }
  };

  const realBalance = Number(currentUser?.walletBalance ?? 0);

  return (
    <header className="shrink-0 z-40 h-14 bg-[#080B12]/95 dark:bg-[#080B12]/95 backdrop-blur-md border-b border-white/[0.07] px-4 sm:px-6 flex items-center justify-between gap-4 pt-safe">
      {/* Zone 1: Clean single-line brand wordmark or back navigation */}
      <div className="flex items-center shrink-0">
        {isSubService ? (
          <button
            type="button"
            onClick={() => onSelectTab('chats')}
            className="flex items-center gap-1.5 min-h-[40px] pr-2 text-slate-200 hover:text-white transition-colors whitespace-nowrap shrink-0"
            aria-label="Rudi nyuma"
          >
            <ChevronLeft className="w-5 h-5 text-cyan-400" />
            <span className="text-sm font-semibold">{getTabTitle(activeTab)}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onSelectTab('chats')}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded-lg"
          >
            <span className="w-7 h-7 rounded-lg bg-cyan-500 text-slate-950 font-extrabold text-sm flex items-center justify-center shrink-0">
              Z
            </span>
            <span className="font-bold text-[17px] tracking-tight text-white">
              Zenia
            </span>
          </button>
        )}
      </div>

      {/* Zone 2: Desktop primary navigation (clean typography with subtle active underline) */}
      <nav className="hidden md:flex items-center gap-7 h-full" aria-label="Urambazaji mkuu">
        {mainTabs.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`relative h-full flex items-center text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                isActive
                  ? 'text-white font-semibold'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              {item.label}
              {isActive && (
                <span className="absolute bottom-0 inset-x-0 h-[2px] bg-cyan-400 rounded-t-full" />
              )}
            </button>
          );
        })}
      </nav>

      {/* Zone 3: Minimal functional actions */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {isUserAdmin(currentUser) && (
          <button
            type="button"
            onClick={onOpenAdmin}
            className="hidden sm:flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            title="Jopo la Utawala"
          >
            <Shield className="w-3.5 h-3.5" />
            <span>Admin</span>
          </button>
        )}

        <button
          type="button"
          onClick={onOpenAI}
          className="flex items-center gap-1.5 min-h-[36px] px-2.5 sm:px-3 rounded-lg hover:bg-white/[0.06] text-slate-200 hover:text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
          title="Zenia AI"
          aria-label="Fungua Zenia AI"
        >
          <Sparkles className="w-4 h-4 text-cyan-400" />
          <span className="hidden sm:inline">AI</span>
        </button>

        <button
          type="button"
          onClick={onOpenNotifications}
          className="relative min-h-[36px] min-w-[36px] rounded-lg hover:bg-white/[0.06] text-slate-300 hover:text-white flex items-center justify-center transition-colors shrink-0"
          title="Taarifa"
          aria-label="Taarifa"
        >
          <Bell className="w-[18px] h-[18px]" />
          {unreadNotificationsCount > 0 && (
            <span className="absolute top-1 right-1 min-w-[15px] h-[15px] px-1 rounded-full bg-rose-500 text-[9px] font-bold text-white flex items-center justify-center tabular-nums">
              {unreadNotificationsCount > 9 ? '9+' : unreadNotificationsCount}
            </span>
          )}
        </button>

        {/* User Avatar Menu */}
        <div className="relative" ref={menuRef}>
          {currentUser ? (
            <button
              type="button"
              onClick={() => setIsMenuOpen((v) => !v)}
              className={`min-h-[36px] min-w-[36px] p-0.5 rounded-full transition-all flex items-center justify-center shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                isMenuOpen ? 'ring-2 ring-cyan-400/70' : 'hover:ring-2 hover:ring-white/20'
              }`}
              title="Wasifu na mipangilio"
              aria-label="Menyu ya akaunti"
            >
              <SafeImage
                src={currentUser.photoURL}
                fallbackText={currentUser.displayName}
                fallbackGradient="from-cyan-700 to-blue-800"
                alt={currentUser.displayName}
                className="w-8 h-8 rounded-full object-cover"
              />
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="flex items-center gap-1.5 min-h-[36px] px-3.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs transition-colors whitespace-nowrap shrink-0"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Ingia</span>
            </button>
          )}

          {isMenuOpen && currentUser && (
            <div className="absolute right-0 top-full mt-2 w-60 bg-[#0F1420] border border-white/[0.08] rounded-2xl p-1.5 shadow-2xl z-50">
              <div className="px-3 py-2.5 border-b border-white/[0.06] mb-1">
                <p className="text-sm font-semibold text-white truncate">
                  {currentUser.displayName}
                </p>
                <p className="text-xs text-slate-400 truncate">
                  @{currentUser.username}
                </p>
              </div>

              {isUserAdmin(currentUser) && (
                <button
                  type="button"
                  onClick={() => {
                    setIsMenuOpen(false);
                    onOpenAdmin();
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold text-emerald-300 hover:bg-emerald-500/10 transition-colors text-left"
                >
                  <Shield className="w-4 h-4 shrink-0" />
                  <span>Jopo la Utawala</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setIsMenuOpen(false);
                  onSelectTab('profile');
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-medium text-slate-200 hover:text-white hover:bg-white/[0.05] transition-colors text-left"
              >
                <User className="w-4 h-4 text-slate-400 shrink-0" />
                <span>Wasifu Wangu</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsMenuOpen(false);
                  onSelectTab('wallet');
                }}
                className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-medium text-slate-200 hover:text-white hover:bg-white/[0.05] transition-colors text-left"
              >
                <span className="flex items-center gap-2.5">
                  <Wallet className="w-4 h-4 text-slate-400 shrink-0" />
                  <span>Pochi</span>
                </span>
                <span className="text-[11px] font-mono tabular-nums text-cyan-400">
                  TZS {realBalance.toLocaleString()}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsMenuOpen(false);
                  openPlayer();
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-medium text-slate-200 hover:text-white hover:bg-white/[0.05] transition-colors text-left"
              >
                <Music className="w-4 h-4 text-slate-400 shrink-0" />
                <span>Zenia Beats</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsMenuOpen(false);
                  toggleTheme();
                }}
                className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-medium text-slate-200 hover:text-white hover:bg-white/[0.05] transition-colors text-left"
              >
                <span className="flex items-center gap-2.5">
                  {isDark ? (
                    <Sun className="w-4 h-4 text-slate-400 shrink-0" />
                  ) : (
                    <Moon className="w-4 h-4 text-slate-400 shrink-0" />
                  )}
                  <span>Mandhari</span>
                </span>
                <span className="text-[11px] text-slate-400">
                  {isDark ? 'Mchana' : 'Usiku'}
                </span>
              </button>

              {onOpenOnboarding && (
                <button
                  type="button"
                  onClick={() => {
                    setIsMenuOpen(false);
                    onOpenOnboarding();
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-medium text-slate-200 hover:text-white hover:bg-white/[0.05] transition-colors text-left"
                >
                  <Compass className="w-4 h-4 text-slate-400 shrink-0" />
                  <span>Mwongozo wa Mwanzo</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
