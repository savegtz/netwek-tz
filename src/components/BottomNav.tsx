import React, { useState } from 'react';
import {
  MessageSquare,
  Store,
  Users,
  Compass,
  Calendar,
  Briefcase,
  Car,
  Plus,
  X,
  LayoutGrid,
  Wallet,
  User,
} from 'lucide-react';

interface BottomNavProps {
  activeTab: string;
  onSelectTab: (tab: string) => void;
  onOpenCreateMenu: () => void;
  hasUnreadChats?: boolean;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  onSelectTab,
  onOpenCreateMenu,
  hasUnreadChats = false,
}) => {
  const [servicesMenuOpen, setServicesMenuOpen] = useState(false);

  const isServicesActive = ['events', 'jobs', 'transport', 'wallet', 'profile'].includes(activeTab);

  const serviceItems = [
    {
      id: 'transport',
      label: 'Usafiri',
      sub: 'Teksi na safari',
      icon: Car,
    },
    {
      id: 'wallet',
      label: 'Pochi',
      sub: 'Malipo na salio',
      icon: Wallet,
    },
    {
      id: 'events',
      label: 'Matukio',
      sub: 'Matamasha na tiketi',
      icon: Calendar,
    },
    {
      id: 'jobs',
      label: 'Kazi',
      sub: 'Nafasi za ajira',
      icon: Briefcase,
    },
    {
      id: 'profile',
      label: 'Wasifu',
      sub: 'Akaunti yako',
      icon: User,
    },
  ];

  const primaryTabs = [
    { id: 'chats', label: 'Chats', icon: MessageSquare },
    { id: 'community', label: 'Vikundi', icon: Users },
    { id: 'discover', label: 'Gundua', icon: Compass },
    { id: 'shop', label: 'Soko', icon: Store },
  ];

  return (
    <div className="shrink-0 z-40 bg-[#080B12]/95 dark:bg-[#080B12]/95 backdrop-blur-md border-t border-white/[0.07] pb-safe">
      {/* Services Bottom Sheet */}
      {servicesMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm"
          onClick={() => setServicesMenuOpen(false)}
        >
          <div
            className="w-full max-w-lg bg-[#0F1420] border-t border-white/[0.08] rounded-t-3xl p-5 pb-safe shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 bg-white/20 rounded-full mx-auto mb-4" />

            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-white">Huduma za Zenia</h3>
              <button
                type="button"
                onClick={() => setServicesMenuOpen(false)}
                className="min-h-[36px] min-w-[36px] rounded-full bg-white/[0.06] hover:bg-white/[0.12] text-slate-300 flex items-center justify-center transition-colors"
                aria-label="Funga"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {serviceItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectTab(item.id);
                      setServicesMenuOpen(false);
                    }}
                    className={`flex items-center gap-3 p-3.5 rounded-2xl border text-left transition-colors active:scale-[0.98] ${
                      isActive
                        ? 'bg-cyan-500/15 border-cyan-400/40 text-cyan-300'
                        : 'bg-[#151B2B] border-white/[0.06] hover:border-white/15 text-white'
                    }`}
                  >
                    <Icon className={`w-5 h-5 shrink-0 ${isActive ? 'text-cyan-400' : 'text-slate-300'}`} />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate">{item.label}</p>
                      <p className="text-[11px] text-slate-400 truncate">{item.sub}</p>
                    </div>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => {
                  onOpenCreateMenu();
                  setServicesMenuOpen(false);
                }}
                className="flex items-center gap-3 p-3.5 rounded-2xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-left transition-colors active:scale-[0.98]"
              >
                <Plus className="w-5 h-5 shrink-0 stroke-[2.5]" />
                <div className="min-w-0">
                  <p className="text-sm font-bold truncate">Unda Mpya</p>
                  <p className="text-[11px] text-slate-900/80 truncate">Status, bidhaa, kazi</p>
                </div>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Uniform 5-column aligned mobile navigation bar */}
      <nav className="grid grid-cols-5 items-center h-14 max-w-lg mx-auto px-1" aria-label="Urambazaji wa chini">
        {primaryTabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                onSelectTab(tab.id);
                setServicesMenuOpen(false);
              }}
              className="flex flex-col items-center justify-center gap-1 min-h-[44px] transition-colors active:scale-95"
              aria-label={tab.label}
              aria-current={isActive ? 'page' : undefined}
            >
              <span className="relative flex items-center justify-center w-6 h-5">
                <Icon
                  className={`w-5 h-5 transition-colors ${
                    isActive ? 'text-cyan-400 stroke-[2.2]' : 'text-slate-400 stroke-[1.8]'
                  }`}
                />
                {tab.id === 'chats' && hasUnreadChats && (
                  <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-cyan-400" />
                )}
              </span>
              <span
                className={`text-[11px] leading-none whitespace-nowrap ${
                  isActive ? 'text-cyan-400 font-semibold' : 'text-slate-400 font-medium'
                }`}
              >
                {tab.label}
              </span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => setServicesMenuOpen((v) => !v)}
          className="flex flex-col items-center justify-center gap-1 min-h-[44px] transition-colors active:scale-95"
          aria-label="Huduma"
        >
          <span className="relative flex items-center justify-center w-6 h-5">
            <LayoutGrid
              className={`w-5 h-5 transition-colors ${
                servicesMenuOpen || isServicesActive
                  ? 'text-cyan-400 stroke-[2.2]'
                  : 'text-slate-400 stroke-[1.8]'
              }`}
            />
          </span>
          <span
            className={`text-[11px] leading-none whitespace-nowrap ${
              servicesMenuOpen || isServicesActive
                ? 'text-cyan-400 font-semibold'
                : 'text-slate-400 font-medium'
            }`}
          >
            Huduma
          </span>
        </button>
      </nav>
    </div>
  );
};
