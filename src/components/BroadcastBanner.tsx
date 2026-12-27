/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Bell, X, AlertTriangle, Sparkles, ExternalLink } from 'lucide-react';

export interface BroadcastAnnouncement {
  id: string;
  title: string;
  message: string;
  urgency?: 'normal' | 'high' | 'promo';
  createdAt?: string;
}

interface BroadcastBannerProps {
  onNavigate?: (targetTab: string) => void;
}

export const BroadcastBanner: React.FC<BroadcastBannerProps> = ({ onNavigate }) => {
  const [announcement, setAnnouncement] = useState<BroadcastAnnouncement | null>(() => {
    try {
      const saved = localStorage.getItem('zenia_global_announcement');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const handleUpdate = () => {
      try {
        const saved = localStorage.getItem('zenia_global_announcement');
        setAnnouncement(saved ? JSON.parse(saved) : null);
        setDismissed(false);
      } catch {
        setAnnouncement(null);
      }
    };

    window.addEventListener('zenia_announcement_updated', handleUpdate);
    window.addEventListener('storage', handleUpdate);

    return () => {
      window.removeEventListener('zenia_announcement_updated', handleUpdate);
      window.removeEventListener('storage', handleUpdate);
    };
  }, []);

  if (!announcement || dismissed) return null;

  return (
    <div className="shrink-0 w-full bg-[#0F1420] border-b border-white/[0.07] px-4 sm:px-6 py-2 flex items-center justify-between gap-3 text-xs z-30">
      <div className="flex items-center gap-2.5 min-w-0 flex-1">
        <Bell className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
        <p className="min-w-0 flex-1 truncate text-slate-200">
          <span className="font-semibold text-white mr-1.5">{announcement.title}:</span>
          {announcement.message}
        </p>
      </div>

      <button
        type="button"
        onClick={() => setDismissed(true)}
        className="p-1 rounded-lg hover:bg-white/[0.08] text-slate-400 hover:text-white transition-colors shrink-0"
        title="Funga tangazo"
        aria-label="Funga tangazo"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
