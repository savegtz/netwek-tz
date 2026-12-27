import {
  LiveActivityEvent,
  AuditLogEntry,
  SecurityAlert,
  SupportTicket,
  CommissionConfig,
  AiManagementConfig,
  LiveSpaceDetail,
  AdminJobItem,
} from './types';

// Default Commissions
export const DEFAULT_COMMISSIONS: CommissionConfig = {
  marketplace: 2.5,
  promotedStatus: 10.0,
  liveShopping: 5.0,
  digitalServices: 3.0,
  lastUpdatedBy: 'amytzee@gmail.com',
  lastUpdatedAt: 'Sasa hivi',
};

// Default AI Management State (zero fake usage metrics)
export const DEFAULT_AI_CONFIG: AiManagementConfig = {
  mode: 'active',
  model: 'gemini-2.5-flash',
  rateLimitPerMin: 60,
  dailyBudgetTzs: 150000,
  safetyThreshold: 'strict',
  requestsToday: 0,
  requestsThisMonth: 0,
  successRate: 100,
  avgLatencyMs: 0,
  estimatedCostTzs: 0,
};

export const INITIAL_ACTIVITY_FEED: LiveActivityEvent[] = [];
export const INITIAL_AUDIT_LOGS: AuditLogEntry[] = [];
export const INITIAL_SECURITY_ALERTS: SecurityAlert[] = [];
export const INITIAL_SUPPORT_TICKETS: SupportTicket[] = [];
export const INITIAL_LIVE_SPACES: LiveSpaceDetail[] = [];
export const INITIAL_ADMIN_JOBS: AdminJobItem[] = [];

const LEGACY_DEMO_IDS = new Set([
  'act_1', 'act_2', 'act_3', 'act_4', 'act_5', 'act_6', 'act_7',
  'log_1', 'log_2', 'log_3', 'log_4',
  'sec_1', 'sec_2', 'sec_3',
  'TCK-2026-001', 'TCK-2026-002', 'TCK-2026-003',
  'space_kariakoo', 'space_muziki', 'space_cryptotech',
  'job_1', 'job_2', 'job_3',
]);

// Local Storage Keys
export const STORAGE_KEYS = {
  COMMISSIONS: 'zenia_admin_commissions',
  AI_CONFIG: 'zenia_admin_ai_config',
  AUDIT_LOGS: 'zenia_admin_audit_logs',
  SECURITY_ALERTS: 'zenia_admin_security_alerts',
  SUPPORT_TICKETS: 'zenia_admin_support_tickets',
  LIVE_SPACES: 'zenia_admin_live_spaces',
  ADMIN_JOBS: 'zenia_admin_jobs',
  ACTIVITY_FEED: 'zenia_admin_activity_feed',
};

export class AdminStoreService {
  public static getCommissions(): CommissionConfig {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.COMMISSIONS);
      if (data) return JSON.parse(data);
    } catch {}
    return DEFAULT_COMMISSIONS;
  }

  public static saveCommissions(config: CommissionConfig, adminEmail: string): void {
    const updated = {
      ...config,
      lastUpdatedBy: adminEmail,
      lastUpdatedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    try {
      localStorage.setItem(STORAGE_KEYS.COMMISSIONS, JSON.stringify(updated));
    } catch {}
    this.addAuditLog({
      adminEmail,
      action: 'UPDATE_COMMISSIONS',
      target: 'Ada za Mfumo',
      details: `Soko: ${config.marketplace}%, Status: ${config.promotedStatus}%, Live: ${config.liveShopping}%, Huduma: ${config.digitalServices}%`,
      status: 'success',
    });
  }

  public static getAiConfig(): AiManagementConfig {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.AI_CONFIG);
      if (data) return JSON.parse(data);
    } catch {}
    return DEFAULT_AI_CONFIG;
  }

  public static saveAiConfig(config: AiManagementConfig, adminEmail: string): void {
    try {
      localStorage.setItem(STORAGE_KEYS.AI_CONFIG, JSON.stringify(config));
    } catch {}
    this.addAuditLog({
      adminEmail,
      action: 'UPDATE_AI_CONFIG',
      target: 'Gemini AI Engine',
      details: `Hali: ${config.mode.toUpperCase()}, Mfano: ${config.model}, Kikomo: ${config.rateLimitPerMin}/dakika`,
      status: 'success',
    });
  }

  public static getAuditLogs(): AuditLogEntry[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.AUDIT_LOGS);
      if (data) {
        return (JSON.parse(data) as AuditLogEntry[]).filter((e) => !LEGACY_DEMO_IDS.has(e.id));
      }
    } catch {}
    return [];
  }

  public static addAuditLog(entry: Omit<AuditLogEntry, 'id' | 'timestamp'>): void {
    const current = this.getAuditLogs();
    const newEntry: AuditLogEntry = {
      ...entry,
      id: 'log_' + Date.now(),
      timestamp: 'Sasa hivi (' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ')',
    };
    const updated = [newEntry, ...current].slice(0, 50); // Keep last 50
    try {
      localStorage.setItem(STORAGE_KEYS.AUDIT_LOGS, JSON.stringify(updated));
    } catch {}
  }

  public static getSecurityAlerts(): SecurityAlert[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.SECURITY_ALERTS);
      if (data) {
        return (JSON.parse(data) as SecurityAlert[]).filter((e) => !LEGACY_DEMO_IDS.has(e.id));
      }
    } catch {}
    return [];
  }

  public static saveSecurityAlerts(alerts: SecurityAlert[]): void {
    try {
      localStorage.setItem(STORAGE_KEYS.SECURITY_ALERTS, JSON.stringify(alerts));
    } catch {}
  }

  public static getSupportTickets(): SupportTicket[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.SUPPORT_TICKETS);
      if (data) {
        return (JSON.parse(data) as SupportTicket[]).filter((e) => !LEGACY_DEMO_IDS.has(e.id));
      }
    } catch {}
    return [];
  }

  public static saveSupportTickets(tickets: SupportTicket[]): void {
    try {
      localStorage.setItem(STORAGE_KEYS.SUPPORT_TICKETS, JSON.stringify(tickets));
    } catch {}
  }

  public static getLiveSpaces(): LiveSpaceDetail[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.LIVE_SPACES);
      if (data) {
        return (JSON.parse(data) as LiveSpaceDetail[]).filter((e) => !LEGACY_DEMO_IDS.has(e.id));
      }
    } catch {}
    return [];
  }

  public static saveLiveSpaces(spaces: LiveSpaceDetail[]): void {
    try {
      localStorage.setItem(STORAGE_KEYS.LIVE_SPACES, JSON.stringify(spaces));
    } catch {}
  }

  public static getAdminJobs(): AdminJobItem[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.ADMIN_JOBS);
      if (data) {
        return (JSON.parse(data) as AdminJobItem[]).filter((e) => !LEGACY_DEMO_IDS.has(e.id));
      }
    } catch {}
    return [];
  }

  public static saveAdminJobs(jobs: AdminJobItem[]): void {
    try {
      localStorage.setItem(STORAGE_KEYS.ADMIN_JOBS, JSON.stringify(jobs));
    } catch {}
  }

  public static getActivityFeed(): LiveActivityEvent[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.ACTIVITY_FEED);
      if (data) {
        return (JSON.parse(data) as LiveActivityEvent[]).filter((e) => !LEGACY_DEMO_IDS.has(e.id));
      }
    } catch {}
    return [];
  }

  public static addActivity(event: Omit<LiveActivityEvent, 'id' | 'timestamp' | 'timeAgo'>): void {
    const current = this.getActivityFeed();
    const newEvent: LiveActivityEvent = {
      ...event,
      id: 'act_' + Date.now(),
      timestamp: new Date().toISOString(),
      timeAgo: 'Sasa hivi',
    };
    const updated = [newEvent, ...current].slice(0, 40);
    try {
      localStorage.setItem(STORAGE_KEYS.ACTIVITY_FEED, JSON.stringify(updated));
    } catch {}
  }
}
