// components/Dashboard.tsx
'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { HackathonEvent } from '../types';
import {
  getHackathons,
  saveHackathon,
  deleteHackathon,
  updateHackathonStatus,
  getActivityLogs,
  ActivityLog,
  getNotificationSettings,
  saveNotificationSettings,
  NotificationSettings
} from '../lib/localStorageDB';
import EventCard from './EventCard';
import EventModal from './EventModal';
import TodoList from './TodoList';
import { CalendarGrid } from './CalendarGrid';
import { useToast } from './ToastProvider';
import {
  Plus, LayoutGrid, List, Search, Sun, Moon,
  Bell, Calendar as CalendarIcon, Star, CheckCircle2, Flame,
  Clock, History, ArrowUpRight, X, Settings, Eye, EyeOff
} from 'lucide-react';
import { getBoardCards, BoardCard } from '../lib/localStorageDB';
import { differenceInDays, isPast, parseISO, format } from 'date-fns';

const STATUS_TABS = ['All', 'Needs Research', 'To Apply', 'Applied', 'Idea Submitted', 'Selected', 'Rejected'] as const;
type StatusType = typeof STATUS_TABS[number];

export default function Dashboard() {
  const router = useRouter();
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof window === 'undefined') return 'light';
    const saved = localStorage.getItem('wh_theme') as 'light' | 'dark' | null;
    const preferred = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    return saved || preferred;
  });

  const [events, setEvents] = useState<HackathonEvent[]>(() => {
    if (typeof window === 'undefined') return [];
    const data = localStorage.getItem('wh_hackathons');
    try { return data ? JSON.parse(data) : []; } catch { return []; }
  });

  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>(() => {
    if (typeof window === 'undefined') return [];
    const data = localStorage.getItem('wh_activity_log');
    try { return data ? JSON.parse(data) : []; } catch { return []; }
  });

  const [mutedEvents, setMutedEvents] = useState<string[]>(() => {
    if (typeof window === 'undefined') return [];
    const savedMuted = localStorage.getItem('wh_muted_events');
    if (savedMuted) {
      try { return JSON.parse(savedMuted); } catch {}
    }
    return [];
  });

  const { showToast } = useToast();
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [centerTab, setCenterTab] = useState<'workspace' | 'timeline' | 'calendar'>('workspace');
  const search = '';
  const [modeFilter, setModeFilter] = useState<'All' | 'Online' | 'Offline' | 'Hybrid'>('All');
  const [statusFilter, setStatusFilter] = useState<StatusType>('All');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<HackathonEvent | null>(null);
  const [mounted, setMounted] = useState(false);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [isNotifSettingsOpen, setIsNotifSettingsOpen] = useState(false);
  const [notifSettings, setNotifSettings] = useState<NotificationSettings>({
    muteNativeAlerts: false,
    defaultReminderOffset: 1
  });
  const [dismissedNotifications, setDismissedNotifications] = useState<string[]>(() => {
    if (typeof window === 'undefined') return [];
    const data = localStorage.getItem('wh_dismissed_notifications');
    try { return data ? JSON.parse(data) : []; } catch { return []; }
  });

  // Focus Mode & Command Palette States
  const [isFocusMode, setIsFocusMode] = useState(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [commandSearchQuery, setCommandSearchQuery] = useState('');
  const [boardCards, setBoardCards] = useState<BoardCard[]>([]);

  // ── Helper to apply HTML dark class ───────────────────
  const applyTheme = (t: 'light' | 'dark') => {
    if (typeof window !== 'undefined') {
      document.documentElement.classList.toggle('dark', t === 'dark');
    }
  };

  // ── Database read handlers ─────────────────────────────
  const fetchEvents = useCallback(async () => {
    try {
      const data = await getHackathons();
      setEvents(data);
    } catch (err) {
      console.error('Error fetching events:', err);
    }
  }, []);

  const fetchLogs = useCallback(async () => {
    try {
      const logs = await getActivityLogs();
      setActivityLogs(logs);
    } catch (err) {
      console.error('Error fetching activity logs:', err);
    }
  }, []);

  const fetchNotifSettings = useCallback(async () => {
    try {
      const settings = await getNotificationSettings();
      setNotifSettings(settings);
    } catch (err) {
      console.error('Error fetching notification settings:', err);
    }
  }, []);

  const fetchBoardCards = useCallback(async () => {
    try {
      const data = await getBoardCards();
      setBoardCards(data);
    } catch {}
  }, []);

  // ── Theme & Database init ──────────────────────────────
  useEffect(() => {
    setTimeout(() => {
      setMounted(true);
      fetchEvents();
      fetchLogs();
      fetchNotifSettings();
      fetchBoardCards();
    }, 0);
    applyTheme(theme);

    const handleLogUpdate = () => {
      fetchLogs();
      getHackathons().then(setEvents);
      getBoardCards().then(setBoardCards);
    };

    window.addEventListener('activity_log_updated', handleLogUpdate);
    return () => window.removeEventListener('activity_log_updated', handleLogUpdate);
  }, [fetchEvents, fetchLogs, fetchNotifSettings, fetchBoardCards, theme]);

  // Focus Mode Body Toggle
  useEffect(() => {
    if (isFocusMode) {
      document.body.classList.add('focus-mode');
    } else {
      document.body.classList.remove('focus-mode');
    }
    return () => {
      document.body.classList.remove('focus-mode');
    };
  }, [isFocusMode]);

  // ── Switch Theme ──────────────────────────────────────
  const toggleTheme = () => {
    const next = theme === 'light' ? 'dark' : 'light';
    setTheme(next);
    localStorage.setItem('wh_theme', next);
    applyTheme(next);
  };

  // ── Keyboard shortcut focus (Cmd+K Command Palette) ──
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        setIsCommandPaletteOpen(prev => !prev);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  // ── Saving & Deleting via localStorageDB ───────────────
  const handleSaveEvent = async (event: HackathonEvent) => {
    try {
      await saveHackathon(event);
      setIsModalOpen(false);
      setEditingEvent(null);
      await fetchEvents();
      await fetchLogs();
      showToast(editingEvent ? 'Hackathon updated' : 'Hackathon added', 'success');
    } catch (err) {
      console.error('Error saving event:', err);
      showToast('Failed to save event', 'error');
    }
  };

  const handleDeleteEvent = async (id: string) => {
    if (!confirm('Remove this hackathon from tracking?')) return;
    try {
      await deleteHackathon(id);
      await fetchEvents();
      await fetchLogs();
      showToast('Hackathon removed', 'info');
    } catch (err) {
      console.error('Error deleting event:', err);
      showToast('Failed to delete event', 'error');
    }
  };

  const handleStatusChange = async (id: string, nextStatus: HackathonEvent['status']) => {
    try {
      await updateHackathonStatus(id, nextStatus);
      await fetchEvents();
      await fetchLogs();
      showToast(`Status updated to ${nextStatus}`, 'success');
    } catch (err) {
      console.error('Error updating status:', err);
      showToast('Failed to update status', 'error');
    }
  };

  const handleToggleMute = (id: string) => {
    setMutedEvents(prev => {
      const next = prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id];
      localStorage.setItem('wh_muted_events', JSON.stringify(next));
      showToast(next.includes(id) ? 'Notifications muted' : 'Notifications unmuted', 'info');
      return next;
    });
  };

  // ── Trigger mock browser notification ──────────────────
  const handleTestNotification = async () => {
    if (!('Notification' in window)) {
      alert('Notifications are not supported in your browser.');
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm === 'granted') {
      alert('Test alert scheduled. You will receive it in 5 seconds.');
      setTimeout(() => {
        new Notification('WorkspaceHub Alert', {
          body: 'This is your test notification alert!',
          icon: '/favicon.ico',
        });
      }, 5000);
    } else {
      alert('Please allow notifications in browser permissions.');
    }
  };

  // ── Periodic Deadline Monitor (Spam Protected) ────────
  useEffect(() => {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    
    const checkAndNotify = () => {
      const now = new Date();
      const alertedData = localStorage.getItem('wh_alerted_notifications');
      let alerted: string[] = [];
      try { alerted = alertedData ? JSON.parse(alertedData) : []; } catch {}

      events.forEach(e => {
        if (!e.id || mutedEvents.includes(e.id)) return;
        if (['Selected', 'Rejected', 'Applied'].includes(e.status)) return;
        
        const dl = parseISO(e.registration_deadline);
        const diff = differenceInDays(dl, now);
        const past = isPast(dl) && !e.registration_deadline.startsWith(now.toISOString().split('T')[0]);
        
        const notifyDays = e.notify_before_days ?? notifSettings.defaultReminderOffset;

        // 1. Deadline warning
        if (!past && diff >= 0 && diff <= notifyDays) {
          const key = `${e.id}-deadline-${diff}d`;
          if (!alerted.includes(key) && !dismissedNotifications.includes(key)) {
            if (!notifSettings.muteNativeAlerts) {
              new Notification(`Deadline Approaching: ${e.event_name}`, {
                body: `${diff === 0 ? 'Today' : 'In ' + diff + ' days'} is the deadline.`,
                icon: '/favicon.ico',
              });
            }
            alerted.push(key);
            localStorage.setItem('wh_alerted_notifications', JSON.stringify(alerted));
          }
        }

        // 2. Custom milestones warning
        if (e.custom_dates) {
          e.custom_dates.forEach(m => {
            const milDate = parseISO(m.date);
            const mDiff = differenceInDays(milDate, now);
            const mPast = isPast(milDate) && !m.date.startsWith(now.toISOString().split('T')[0]);
            
            if (!mPast && mDiff >= 0 && mDiff <= 3) {
              const key = `${e.id}-milestone-${m.id}-${mDiff}d`;
              if (!alerted.includes(key) && !dismissedNotifications.includes(key)) {
                if (!notifSettings.muteNativeAlerts) {
                  new Notification(`Milestone Approaching: ${m.label}`, {
                    body: `${e.event_name} milestone is ${mDiff === 0 ? 'today' : 'in ' + mDiff + ' days'}.`,
                    icon: '/favicon.ico',
                  });
                }
                alerted.push(key);
                localStorage.setItem('wh_alerted_notifications', JSON.stringify(alerted));
              }
            }
          });
        }
      });
    };

    // Run immediately and then every 30 seconds
    checkAndNotify();
    const intervalId = setInterval(checkAndNotify, 30000);
    return () => clearInterval(intervalId);
  }, [events, mutedEvents, dismissedNotifications, notifSettings]);

  const activeNotifications = useMemo(() => {
    const list: Array<{
      key: string;
      title: string;
      body: string;
      eventId: string;
      type?: 'deadline' | 'milestone' | 'overdue';
    }> = [];

    const now = new Date();
    events.forEach(e => {
      if (!e.id || mutedEvents.includes(e.id)) return;

      const dl = parseISO(e.registration_deadline);
      const diff = differenceInDays(dl, now);
      const past = isPast(dl) && !e.registration_deadline.startsWith(now.toISOString().split('T')[0]);
      
      const notifyDays = e.notify_before_days ?? notifSettings.defaultReminderOffset;

      // 1. Overdue warning
      if (past && ['Needs Research', 'To Apply'].includes(e.status)) {
        const key = `${e.id}-overdue`;
        if (!dismissedNotifications.includes(key)) {
          list.push({
            key,
            title: `Deadline Passed: ${e.event_name}`,
            body: `Passed on ${format(parseISO(e.registration_deadline), 'dd/MM/yyyy')}. Please update status.`,
            eventId: e.id!,
            type: 'overdue'
          });
        }
      }

      if (['Selected', 'Rejected', 'Applied'].includes(e.status)) return;

      // 2. Deadline approaching
      if (!past && diff >= 0 && diff <= notifyDays) {
        const key = `${e.id}-deadline-${diff}d`;
        if (!dismissedNotifications.includes(key)) {
          list.push({
            key,
            title: `Deadline Closing: ${e.event_name}`,
            body: `${diff === 0 ? 'Today' : 'In ' + diff + ' days'} is the deadline.`,
            eventId: e.id!,
            type: 'deadline'
          });
        }
      }

      // 3. Milestone approaching
      if (e.custom_dates) {
        e.custom_dates.forEach(m => {
          const milDate = parseISO(m.date);
          const mDiff = differenceInDays(milDate, now);
          const mPast = isPast(milDate) && !m.date.startsWith(now.toISOString().split('T')[0]);
          
          if (!mPast && mDiff >= 0 && mDiff <= 3) {
            const key = `${e.id}-milestone-${m.id}-${mDiff}d`;
            if (!dismissedNotifications.includes(key)) {
              list.push({
                key,
                title: `${m.label} Approaching`,
                body: `${e.event_name}: Milestone is ${mDiff === 0 ? 'today' : 'in ' + mDiff + ' days'}.`,
                eventId: e.id!,
                type: 'milestone'
              });
            }
          }
        });
      }
    });

    return list;
  }, [events, mutedEvents, dismissedNotifications, notifSettings.defaultReminderOffset]);

  // ── Notifications Center Handlers ──────────────────────
  const handleDismissNotification = (key: string) => {
    setDismissedNotifications(prev => {
      const next = [...prev, key];
      localStorage.setItem('wh_dismissed_notifications', JSON.stringify(next));
      return next;
    });
  };

  const handleDismissAllNotifications = () => {
    const keysToDismiss = activeNotifications.map(n => n.key);
    setDismissedNotifications(prev => {
      const next = Array.from(new Set([...prev, ...keysToDismiss]));
      localStorage.setItem('wh_dismissed_notifications', JSON.stringify(next));
      return next;
    });
  };

  const handleSaveNotifSettings = async (settings: NotificationSettings) => {
    try {
      await saveNotificationSettings(settings);
      setNotifSettings(settings);
      setIsNotifSettingsOpen(false);
      showToast('Notification settings saved', 'success');
    } catch (err) {
      console.error(err);
      showToast('Failed to save settings', 'error');
    }
  };

  const handleClearDismissed = () => {
    setDismissedNotifications([]);
    localStorage.removeItem('wh_dismissed_notifications');
    localStorage.removeItem('wh_alerted_notifications');
    showToast('Dismissed alerts reset', 'info');
  };

  // ── Computed Values (Stats) ───────────────────────────
  const stats = useMemo(() => {
    const total = events.length;
    const pinned = events.filter(e => e.is_pinned).length;
    const active = events.filter(e => !['Selected', 'Rejected'].includes(e.status)).length;
    const urgent = events.filter(e => {
      const dl = parseISO(e.registration_deadline);
      const diff = differenceInDays(dl, new Date());
      const past = isPast(dl) && !e.registration_deadline.startsWith(new Date().toISOString().split('T')[0]);
      return !past && diff <= 3 && diff >= 0;
    }).length;
    return { total, pinned, active, urgent };
  }, [events]);

  const urgentEvents = useMemo(() =>
    events.filter(e => {
      const dl = parseISO(e.registration_deadline);
      const diff = differenceInDays(dl, new Date());
      const past = isPast(dl) && !e.registration_deadline.startsWith(new Date().toISOString().split('T')[0]);
      return !past && diff <= 3 && diff >= 0 && !['Selected', 'Rejected', 'Applied'].includes(e.status);
    }),
    [events]
  );

  const processedEvents = useMemo(() => {
    return events
      .filter(e => {
        const q = search.toLowerCase();
        const matchSearch = !q ||
          e.event_name.toLowerCase().includes(q) ||
          e.organizer.toLowerCase().includes(q);
        const matchMode = modeFilter === 'All' || e.event_mode === modeFilter;
        const matchStatus = statusFilter === 'All' || e.status === statusFilter;
        return matchSearch && matchMode && matchStatus;
      })
      .sort((a, b) => {
        const pastA = isPast(parseISO(a.registration_deadline)) && !a.registration_deadline.startsWith(new Date().toISOString().split('T')[0]);
        const pastB = isPast(parseISO(b.registration_deadline)) && !b.registration_deadline.startsWith(new Date().toISOString().split('T')[0]);
        if (pastA !== pastB) return pastA ? 1 : -1;
        if (a.is_pinned !== b.is_pinned) return a.is_pinned ? -1 : 1;
        return new Date(a.registration_deadline).getTime() - new Date(b.registration_deadline).getTime();
      });
  }, [events, search, modeFilter, statusFilter]);

  // Combined timeline of all registration deadlines + milestones
  const chronologicalTimeline = useMemo(() => {
    const timelineItems: Array<{
      date: string;
      title: string;
      event: HackathonEvent;
      label: string;
      isDeadline: boolean;
      daysRemaining: number;
    }> = [];

    events.forEach(e => {
      // Add primary registration deadline
      const deadlineDate = parseISO(e.registration_deadline);
      timelineItems.push({
        date: e.registration_deadline,
        title: e.event_name,
        event: e,
        label: 'Registration Deadline',
        isDeadline: true,
        daysRemaining: differenceInDays(deadlineDate, new Date())
      });

      // Add custom milestones
      if (e.custom_dates) {
        e.custom_dates.forEach(m => {
          const milDate = parseISO(m.date);
          timelineItems.push({
            date: m.date,
            title: e.event_name,
            event: e,
            label: m.label,
            isDeadline: false,
            daysRemaining: differenceInDays(milDate, new Date())
          });
        });
      }
    });

    return timelineItems.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  }, [events]);

  const openAdd = () => { setEditingEvent(null); setIsModalOpen(true); };
  const openEdit = (e: HackathonEvent) => { setEditingEvent(e); setIsModalOpen(true); };

  if (!mounted) {
    return (
      <div className="flex items-center justify-center py-20 min-h-screen" style={{ background: 'var(--surface-1)' }}>
        <div
          className="animate-spin rounded-full"
          style={{
            width: '24px', height: '24px',
            border: '2px solid var(--border)',
            borderTopColor: 'var(--color-accent)',
          }}
        />
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', background: 'var(--surface-1)' }}>

      {/* ── Top Header ── */}
      <header
        className="sticky top-0 z-30"
        style={{
          background: 'var(--surface-0)',
          borderBottom: '1px solid var(--border)',
          backdropFilter: 'blur(8px)',
        }}
      >
        <div
          className="flex items-center justify-between gap-4 px-4 sm:px-6"
          style={{ height: '52px', maxWidth: '1200px', margin: '0 auto' }}
        >
          <div className="flex items-center gap-2">
            <h1 style={{ fontSize: '15px', fontWeight: 600, color: 'var(--text-primary)' }}>
              Workspace Dashboard
            </h1>
          </div>

          {/* Search — Center (Triggers Command Palette Modal) */}
          <div className="flex-1 hidden sm:flex cursor-pointer animate-fade-in" style={{ maxWidth: '300px' }} onClick={() => setIsCommandPaletteOpen(true)}>
            <div className="relative w-full pointer-events-none">
              <Search
                size={13}
                className="absolute left-3 top-1/2 -translate-y-1/2"
                style={{ color: 'var(--text-tertiary)' }}
              />
              <div
                className="input flex items-center justify-between text-left text-zinc-400 dark:text-zinc-500 select-none border border-zinc-200 dark:border-zinc-800"
                style={{ paddingLeft: '34px', paddingRight: '12px', fontSize: '13px', height: '36px', display: 'flex', alignItems: 'center' }}
              >
                <span>Search Workspace...</span>
                <kbd
                  className="font-mono text-[10px] px-1.5 py-0.5 rounded border bg-surface-2"
                  style={{ borderColor: 'var(--border)', color: 'var(--text-tertiary)' }}
                >
                  ⌘K
                </kbd>
              </div>
            </div>
          </div>

          {/* Theme, Focus Mode, Notification, & Add */}
          <div className="flex items-center gap-2">
            {/* Focus Mode Toggle */}
            <button
              onClick={() => {
                setIsFocusMode(!isFocusMode);
                setCenterTab('workspace'); // force workspace view
              }}
              className="btn-icon relative"
              title="Toggle Focus Mode"
              style={{
                width: '32px', height: '32px',
                background: isFocusMode ? 'var(--surface-3)' : 'transparent',
                borderColor: isFocusMode ? 'var(--text-primary)' : 'transparent'
              }}
            >
              {isFocusMode ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>

            <button onClick={toggleTheme} className="btn-icon" title="Switch Theme">
              {theme === 'light' ? <Moon size={15} /> : <Sun size={15} />}
            </button>
            {/* Notifications Bell Dropdown */}
            <div className="relative">
              <button
                onClick={() => setIsNotifOpen(!isNotifOpen)}
                className="btn-icon relative"
                title="Notifications"
                style={{ width: '32px', height: '32px' }}
              >
                <Bell size={15} />
                {activeNotifications.length > 0 && (
                  <span
                    className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full border-2"
                    style={{ borderColor: 'var(--surface-0)' }}
                  />
                )}
              </button>

              {isNotifOpen && (
                <div
                  className="absolute right-0 mt-2 w-72 card shadow-lg p-3 z-50 animate-modal-in"
                  style={{
                    background: 'var(--surface-0)',
                    borderColor: 'var(--border)',
                    right: '-4px'
                  }}
                >
                  <div className="flex items-center justify-between border-b pb-2 mb-2" style={{ borderColor: 'var(--border)' }}>
                    <span className="text-xs font-semibold text-primary flex items-center gap-1.5">
                      Notifications
                      <button
                        onClick={(e) => { e.stopPropagation(); setIsNotifSettingsOpen(true); setIsNotifOpen(false); }}
                        className="text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 p-0.5"
                        title="Notification Settings"
                      >
                        <Settings size={12} />
                      </button>
                    </span>
                    {activeNotifications.length > 0 && (
                      <button
                        onClick={handleDismissAllNotifications}
                        className="text-[10px] text-indigo-600 dark:text-indigo-400 hover:underline font-medium"
                      >
                        Dismiss All
                      </button>
                    )}
                  </div>
                  {activeNotifications.length === 0 ? (
                    <div className="text-center py-6">
                      <p className="text-xs" style={{ color: 'var(--text-tertiary)' }}>
                        No new notifications
                      </p>
                      <button
                        onClick={(e) => { e.stopPropagation(); handleTestNotification(); }}
                        className="text-[10px] text-indigo-600 dark:text-indigo-400 mt-2 hover:underline"
                      >
                        Trigger test alert
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-60 overflow-y-auto scrollbar-none">
                      {activeNotifications.map(n => (
                        <div key={n.key} className="flex gap-2 p-2 rounded bg-surface-1 border border-border text-xs">
                          <div className="flex-1">
                            <span className="font-semibold text-primary block text-[12.5px]">{n.title}</span>
                            <span className="text-[11px] block mt-0.5" style={{ color: 'var(--text-secondary)' }}>{n.body}</span>
                          </div>
                          <button
                            onClick={(e) => { e.stopPropagation(); handleDismissNotification(n.key); }}
                            className="text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 self-start p-0.5"
                          >
                            <X size={13} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
            <button onClick={openAdd} className="btn-primary" style={{ padding: '5px 10px', fontSize: '12px' }}>
              <Plus size={13} />
              <span>Add Event</span>
            </button>
          </div>
        </div>
      </header>

      {/* ── Main Layout ── */}
      <main style={{ maxWidth: '1200px', margin: '0 auto', padding: '16px' }}>

        {/* Mobile Search - triggers command palette */}
        <div className="sm:hidden mb-4 cursor-pointer animate-fade-in" onClick={() => setIsCommandPaletteOpen(true)}>
          <div className="relative w-full pointer-events-none">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-tertiary)' }} />
            <div
              className="input flex items-center justify-between text-left text-zinc-400 dark:text-zinc-500 select-none border border-zinc-200 dark:border-zinc-800"
              style={{ paddingLeft: '32px', paddingRight: '12px', fontSize: '13px', height: '36px', display: 'flex', alignItems: 'center' }}
            >
              <span>Search Workspace... (Cmd+K)</span>
            </div>
          </div>
        </div>

        {/* ── Stats Summary Grid ── */}
        {!isFocusMode && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
            {[
              { label: 'Total Tracked', value: stats.total, icon: <CalendarIcon size={14} /> },
              { label: 'Pinned Focus', value: stats.pinned, icon: <Star size={14} /> },
              { label: 'Active Stages', value: stats.active, icon: <CheckCircle2 size={14} /> },
              { label: 'Urgent Deadlines', value: stats.urgent, icon: <Flame size={14} />, alert: stats.urgent > 0 },
            ].map(s => (
              <div key={s.label} className="card p-4 flex items-center gap-3.5">
                <span style={{ color: s.alert ? '#ef4444' : 'var(--text-secondary)' }}>{s.icon}</span>
                <div>
                  <p style={{ fontSize: '22px', fontWeight: 700, color: s.alert && s.value > 0 ? '#ef4444' : 'var(--text-primary)', lineHeight: 1 }}>
                    {s.value}
                  </p>
                  <p style={{ fontSize: '13px', color: 'var(--text-tertiary)', marginTop: '2px', fontWeight: 500 }}>
                    {s.label}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* ── Urgent Warnings banner ── */}
        {!isFocusMode && urgentEvents.length > 0 && (
          <div
            className="mb-5 rounded-lg px-4 py-2.5 flex items-center justify-between"
            style={{
              background: 'rgba(239, 68, 68, 0.08)',
              border: '1px solid rgba(239, 68, 68, 0.2)',
            }}
          >
            <div className="flex items-center gap-2">
              <Flame size={14} className="text-red-500 animate-pulse" />
              <span style={{ fontSize: '12px', fontWeight: 500, color: 'var(--text-primary)' }}>
                {urgentEvents.length} registration deadline{urgentEvents.length > 1 ? 's' : ''} closing in 3 days!
              </span>
            </div>
            <div className="flex gap-2">
              {urgentEvents.slice(0, 2).map(e => (
                <span key={e.id} className="text-[11px] font-mono bg-red-100 dark:bg-red-950/40 text-red-600 dark:text-red-400 px-2 py-0.5 rounded">
                  {e.event_name}: {differenceInDays(parseISO(e.registration_deadline), new Date()) === 0 ? 'Today' : `${differenceInDays(parseISO(e.registration_deadline), new Date())}d`}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* ── Responsive Three-Column Workspace Grid ── */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">

          {/* ── Columns 1 & 2: Center Content Feed (span 8) ── */}
          <div className="lg:col-span-8 space-y-4">

            {/* View Selection Bar (Workspace vs Timeline vs Calendar) */}
            <div className="flex items-center justify-between border-b" style={{ borderColor: 'var(--border)' }}>
              <div className="flex gap-4">
                <button
                  onClick={() => setCenterTab('workspace')}
                  className="pb-2 text-[14px] font-bold transition-all relative"
                  style={{
                    color: centerTab === 'workspace' ? 'var(--color-accent)' : 'var(--text-secondary)'
                  }}
                >
                  Workspace Feed
                  {centerTab === 'workspace' && (
                    <div className="absolute bottom-0 left-0 right-0 h-[2.5px]" style={{ background: 'var(--color-accent)' }} />
                  )}
                </button>
                <button
                  onClick={() => setCenterTab('timeline')}
                  className="pb-2 text-[14px] font-bold transition-all relative"
                  style={{
                    color: centerTab === 'timeline' ? 'var(--color-accent)' : 'var(--text-secondary)'
                  }}
                >
                  Milestone Timeline
                  {centerTab === 'timeline' && (
                    <div className="absolute bottom-0 left-0 right-0 h-[2.5px]" style={{ background: 'var(--color-accent)' }} />
                  )}
                </button>
                <button
                  onClick={() => setCenterTab('calendar')}
                  className="pb-2 text-[14px] font-bold transition-all relative"
                  style={{
                    color: centerTab === 'calendar' ? 'var(--color-accent)' : 'var(--text-secondary)'
                  }}
                >
                  Calendar Grid
                  {centerTab === 'calendar' && (
                    <div className="absolute bottom-0 left-0 right-0 h-[2.5px]" style={{ background: 'var(--color-accent)' }} />
                  )}
                </button>
              </div>
            </div>

            {/* Workspace Filter Toolbar */}
            {centerTab === 'workspace' ? (
              <>
                <div className="card flex flex-col md:flex-row justify-between items-start md:items-center gap-3 p-3">
                  {/* Status tabs */}
                  <div className="flex-1 flex gap-1 overflow-x-auto scrollbar-none pb-1 md:pb-0 w-full">
                    {STATUS_TABS.map(tab => {
                      const count = tab === 'All'
                        ? events.length
                        : events.filter(e => e.status === tab).length;
                      const isActive = statusFilter === tab;
                      return (
                        <button
                          key={tab}
                          onClick={() => setStatusFilter(tab)}
                          className="btn-ghost shrink-0"
                          style={{
                            fontSize: '12.5px',
                            padding: '6px 10px',
                            fontWeight: isActive ? 600 : 400,
                            color: isActive ? 'var(--color-accent)' : 'var(--text-secondary)',
                            background: isActive ? 'var(--surface-2)' : 'transparent',
                            borderRadius: '4px',
                          }}
                        >
                          {tab === 'All' ? 'All' : tab}
                          <span style={{ marginLeft: '4px', opacity: 0.6 }}>{count}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Format & view mode toggles */}
                  <div className="flex w-full md:w-auto items-center justify-between md:justify-end gap-2 shrink-0">
                    <select
                      className="select"
                      style={{ padding: '6px 28px 6px 10px', fontSize: '13px' }}
                      value={modeFilter}
                      onChange={e => setModeFilter(e.target.value as 'All' | 'Online' | 'Offline' | 'Hybrid')}
                    >
                      <option value="All">All Formats</option>
                      <option value="Online">Online</option>
                      <option value="Offline">Offline</option>
                      <option value="Hybrid">Hybrid</option>
                    </select>

                    <div className="flex border rounded-md overflow-hidden" style={{ borderColor: 'var(--border)' }}>
                      <button
                        onClick={() => setViewMode('grid')}
                        className="btn-icon"
                        style={{
                          borderRadius: 0,
                          background: viewMode === 'grid' ? 'var(--surface-2)' : 'transparent',
                          color: viewMode === 'grid' ? 'var(--text-primary)' : 'var(--text-tertiary)',
                          padding: '4px 6px',
                        }}
                      >
                        <LayoutGrid size={13} />
                      </button>
                      <button
                        onClick={() => setViewMode('list')}
                        className="btn-icon"
                        style={{
                          borderRadius: 0,
                          background: viewMode === 'list' ? 'var(--surface-2)' : 'transparent',
                          color: viewMode === 'list' ? 'var(--text-primary)' : 'var(--text-tertiary)',
                          padding: '4px 6px',
                          borderLeft: '1px solid var(--border)',
                        }}
                      >
                        <List size={13} />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Hackathons Feed Lists */}
                {processedEvents.length === 0 ? (
                  <div className="card p-12 text-center" style={{ borderStyle: 'dashed' }}>
                    <p style={{ fontSize: '13px', color: 'var(--text-secondary)', fontWeight: 500 }}>
                      No tracked hackathons match these filters.
                    </p>
                    <button onClick={openAdd} className="btn-primary mt-3 text-xs" style={{ padding: '6px 12px' }}>
                      <Plus size={13} /> Add Hackathon
                    </button>
                  </div>
                ) : viewMode === 'list' ? (
                  <div className="space-y-2">
                    {processedEvents.map(event => (
                      <EventCard
                        key={event.id}
                        event={{ ...event, mute_notifications: event.id ? mutedEvents.includes(event.id) : false }}
                        onEdit={openEdit}
                        onDelete={handleDeleteEvent}
                        onStatusChange={handleStatusChange}
                        onToggleMute={handleToggleMute}
                        layout="list"
                      />
                    ))}
                  </div>
                ) : (
                  <div className="grid gap-3 grid-cols-1 md:grid-cols-2">
                    {processedEvents.map(event => (
                      <EventCard
                        key={event.id}
                        event={{ ...event, mute_notifications: event.id ? mutedEvents.includes(event.id) : false }}
                        onEdit={openEdit}
                        onDelete={handleDeleteEvent}
                        onStatusChange={handleStatusChange}
                        onToggleMute={handleToggleMute}
                        layout="grid"
                      />
                    ))}
                  </div>
                )}
              </>
            ) : centerTab === 'timeline' ? (
              /* Calendar Timeline View */
              <div className="space-y-4">
                <div className="card p-4">
                  <h3 className="text-xs font-semibold mb-4 uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
                    Milestone Calendar Timeline
                  </h3>
                  {chronologicalTimeline.length === 0 ? (
                    <p className="text-xs py-8 text-center" style={{ color: 'var(--text-tertiary)' }}>
                      No hackathon registration deadlines or milestones recorded.
                    </p>
                  ) : (
                    <div className="relative border-l pl-4 ml-2 space-y-5" style={{ borderColor: 'var(--border)' }}>
                      {chronologicalTimeline.map((item, index) => {
                        const isPastItem = item.daysRemaining < 0;
                        const isClose = !isPastItem && item.daysRemaining <= 3;
                        return (
                          <div key={index} className="relative group">
                            {/* Chronological Circle */}
                            <span
                              className="absolute -left-[21px] top-1.5 w-2.5 h-2.5 rounded-full border border-surface-0 transition-transform group-hover:scale-125"
                              style={{
                                background: isPastItem
                                  ? 'var(--text-tertiary)'
                                  : item.isDeadline
                                  ? 'var(--color-accent)'
                                  : '#10b981',
                                outline: isClose ? '4px solid rgba(239,68,68,0.2)' : 'none',
                                borderColor: 'var(--surface-0)'
                              }}
                            />
                            {/* Content */}
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded card">
                              <div>
                                <span className="text-[10px] font-mono px-2 py-0.5 rounded mr-2"
                                  style={{
                                    background: item.isDeadline ? 'rgba(124,58,237,0.1)' : 'rgba(16,185,129,0.1)',
                                    color: item.isDeadline ? 'var(--color-accent)' : '#10b981',
                                  }}
                                >
                                  {item.label}
                                </span>
                                <h4 className="text-sm font-semibold inline-block text-primary mt-1 sm:mt-0">
                                  {item.title}
                                </h4>
                                <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                                  Date: {format(parseISO(item.date), 'dd MMMM yyyy')} ({item.event.event_mode})
                                </p>
                              </div>
                              <div className="text-right shrink-0">
                                {isPastItem ? (
                                  <span className="text-xs text-stone-400">Passed</span>
                                ) : item.daysRemaining === 0 ? (
                                  <span className="text-xs font-semibold text-red-600 bg-red-50 px-2 py-0.5 rounded">Today</span>
                                ) : (
                                  <span className="text-xs font-semibold text-stone-600 dark:text-stone-300">
                                    In {item.daysRemaining} days
                                  </span>
                                )}
                                {item.event.event_url && (
                                  <a
                                    href={item.event.event_url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="ml-2 inline-flex items-center text-[10px] text-indigo-600 hover:text-indigo-700"
                                  >
                                    URL <ArrowUpRight size={10} />
                                  </a>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              /* Monthly Calendar Grid View */
              <CalendarGrid events={events} onEditEvent={openEdit} />
            )}
          </div>

          {/* ── Column 3: Right Sidebar Panel (span 4) ── */}
          <div className="lg:col-span-4 space-y-4 lg:sticky lg:top-[68px]">

            {/* Upcoming Deadlines Widget */}
            <div className="card p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider mb-3 flex items-center gap-1.5" style={{ color: 'var(--text-secondary)' }}>
                <Clock size={12} /> Upcoming Deadlines
              </h3>
              {events.filter(e => {
                const d = differenceInDays(parseISO(e.registration_deadline), new Date());
                const past = isPast(parseISO(e.registration_deadline)) && !e.registration_deadline.startsWith(new Date().toISOString().split('T')[0]);
                return !past && d >= 0 && d <= 14;
              }).length === 0 ? (
                <p className="text-xs text-center py-2" style={{ color: 'var(--text-tertiary)' }}>
                  No deadlines within 2 weeks.
                </p>
              ) : (
                <div className="space-y-2">
                  {events
                    .filter(e => {
                      const d = differenceInDays(parseISO(e.registration_deadline), new Date());
                      const past = isPast(parseISO(e.registration_deadline)) && !e.registration_deadline.startsWith(new Date().toISOString().split('T')[0]);
                      return !past && d >= 0 && d <= 14;
                    })
                    .sort((a, b) => new Date(a.registration_deadline).getTime() - new Date(b.registration_deadline).getTime())
                    .slice(0, 5)
                    .map(e => {
                      const d = differenceInDays(parseISO(e.registration_deadline), new Date());
                      return (
                        <div key={e.id} className="flex items-center gap-2 text-xs py-1.5 border-b last:border-0" style={{ borderColor: 'var(--border)' }}>
                          <span
                            className="w-1.5 h-1.5 rounded-full shrink-0"
                            style={{
                              background: d <= 3 ? '#ef4444' : d <= 7 ? '#f59e0b' : 'var(--border-strong)',
                            }}
                          />
                          <span className="font-medium truncate flex-1" style={{ color: 'var(--text-primary)' }}>
                            {e.event_name}
                          </span>
                          <span className="font-mono text-[10px]" style={{ color: d <= 3 ? '#dc2626' : 'var(--text-secondary)' }}>
                            {d === 0 ? 'Today' : `${d}d`}
                          </span>
                        </div>
                      );
                    })}
                </div>
              )}
            </div>

            {/* Focus board / Daily Focus Todo list widget */}
            <div className="card p-3">
              <TodoList />
            </div>

            {/* Recent Activity Log Widget */}
            <div className="card p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider mb-3 flex items-center gap-1.5" style={{ color: 'var(--text-secondary)' }}>
                <History size={12} /> Audit Activity Log
              </h3>
              {activityLogs.length === 0 ? (
                <p className="text-xs text-center py-2" style={{ color: 'var(--text-tertiary)' }}>
                  No recent activities recorded.
                </p>
              ) : (
                <div className="space-y-3 max-h-[220px] overflow-y-auto scrollbar-none">
                  {activityLogs.slice(0, 7).map(log => (
                    <div key={log.id} className="text-[11px] leading-relaxed">
                      <span style={{ color: 'var(--text-primary)' }}>{log.text}</span>
                      <span className="block text-[9px]" style={{ color: 'var(--text-tertiary)', marginTop: '1px' }}>
                        {format(parseISO(log.timestamp), 'dd MMM, HH:mm:ss')}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

          </div>

        </div>
      </main>

      {/* ── Modal popup dialog for Add/Edit ── */}
      <EventModal
        key={isModalOpen ? (editingEvent?.id || 'new') : 'closed'}
        isOpen={isModalOpen}
        onClose={() => { setIsModalOpen(false); setEditingEvent(null); }}
        onSave={handleSaveEvent}
        eventToEdit={editingEvent}
      />

      {/* ── Modal popup dialog for Notification Settings ── */}
      {isNotifSettingsOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]"
          onClick={(e) => { if (e.target === e.currentTarget) setIsNotifSettingsOpen(false); }}
        >
          <div
            className="w-full flex flex-col bg-surface-0 border rounded shadow-xl overflow-hidden p-4 space-y-4"
            style={{ maxWidth: '400px', borderColor: 'var(--border)' }}
          >
            <div className="flex items-center justify-between border-b pb-2" style={{ borderColor: 'var(--border)' }}>
              <h3 className="text-xs font-semibold text-primary flex items-center gap-1.5">
                <Settings size={13} /> Notification Preferences
              </h3>
              <button onClick={() => setIsNotifSettingsOpen(false)} className="btn-icon">
                <X size={14} />
              </button>
            </div>
            
            <div className="space-y-3">
              {/* Toggle browser notifications */}
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-semibold text-primary block">Mute Browser Popups</span>
                  <span className="text-[9px]" style={{ color: 'var(--text-secondary)' }}>Mute native desktop notifications</span>
                </div>
                <input
                  type="checkbox"
                  checked={notifSettings.muteNativeAlerts}
                  onChange={(e) => setNotifSettings(prev => ({ ...prev, muteNativeAlerts: e.target.checked }))}
                  className="rounded border"
                />
              </div>

              {/* Lead offset days */}
              <div>
                <label className="label text-[10px]">Default Deadline Reminder Offset</label>
                <select
                  value={notifSettings.defaultReminderOffset}
                  onChange={(e) => setNotifSettings(prev => ({ ...prev, defaultReminderOffset: parseInt(e.target.value) }))}
                  className="select w-full py-1.5 text-xs"
                >
                  <option value={1}>1 Day before</option>
                  <option value={2}>2 Days before</option>
                  <option value={3}>3 Days before</option>
                  <option value={5}>5 Days before</option>
                  <option value={7}>7 Days before</option>
                </select>
              </div>

              {/* Reset dismissed notifications */}
              <div className="border-t pt-3" style={{ borderColor: 'var(--border)' }}>
                <button
                  type="button"
                  onClick={handleClearDismissed}
                  className="btn-secondary w-full text-center text-xs justify-center"
                >
                  Reset Dismissed Alerts
                </button>
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t pt-3" style={{ borderColor: 'var(--border)' }}>
              <button
                type="button"
                onClick={() => setIsNotifSettingsOpen(false)}
                className="btn-secondary"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleSaveNotifSettings(notifSettings)}
                className="btn-primary"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Command Palette (Cmd + K Overlay) ── */}
      {isCommandPaletteOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] px-4 bg-black/60 backdrop-blur-[1.5px]"
          onClick={() => setIsCommandPaletteOpen(false)}
        >
          <div
            className="w-full flex flex-col bg-surface-0 border rounded-lg shadow-2xl overflow-hidden max-w-lg"
            style={{
              borderColor: 'var(--border)',
              animation: 'modal-in 120ms ease-out',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Search Header */}
            <div className="flex items-center gap-2.5 px-3.5 py-2.5 border-b" style={{ borderColor: 'var(--border)' }}>
              <Search size={15} style={{ color: 'var(--text-tertiary)' }} />
              <input
                type="text"
                autoFocus
                placeholder="Search hackathons, tasks, or type actions..."
                className="flex-1 bg-transparent border-none outline-none text-[13.5px]"
                style={{ color: 'var(--text-primary)' }}
                value={commandSearchQuery}
                onChange={e => setCommandSearchQuery(e.target.value)}
              />
              <button
                onClick={() => setIsCommandPaletteOpen(false)}
                className="text-[10px] font-mono border px-1.5 py-0.5 rounded bg-surface-2"
                style={{ borderColor: 'var(--border)', color: 'var(--text-tertiary)' }}
              >
                ESC
              </button>
            </div>

            {/* Results Body */}
            <div className="max-h-[360px] overflow-y-auto p-2 space-y-3.5 scrollbar-none">
              {/* Quick Actions List */}
              <div className="space-y-1">
                <p className="text-[10px] font-bold text-zinc-400 dark:text-zinc-500 uppercase tracking-wider px-2.5 py-1">
                  Quick Actions
                </p>
                {[
                  { label: 'Create New Hackathon Event', action: () => { setIsCommandPaletteOpen(false); openAdd(); } },
                  { label: 'Go to Project Kanban Board', action: () => { router.push('/board'); } },
                  { label: 'Toggle Focus Mode', action: () => { setIsCommandPaletteOpen(false); setIsFocusMode(prev => !prev); } },
                  { label: 'Toggle Interface Theme (Dark/Light)', action: () => { setIsCommandPaletteOpen(false); toggleTheme(); } },
                ]
                  .filter(a => !commandSearchQuery || a.label.toLowerCase().includes(commandSearchQuery.toLowerCase()))
                  .map((a, idx) => (
                    <button
                      key={idx}
                      onClick={a.action}
                      className="w-full text-left text-xs px-2.5 py-2 hover:bg-surface-2 rounded font-semibold transition-colors flex items-center justify-between"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      <span>{a.label}</span>
                      <span className="text-[10px] opacity-40 font-mono">Action</span>
                    </button>
                  ))}
              </div>

              {/* Matched Hackathons */}
              {commandSearchQuery.trim() !== '' && (
                <div className="space-y-1">
                  <p className="text-[10px] font-bold text-zinc-400 dark:text-zinc-500 uppercase tracking-wider px-2.5 py-1">
                    Hackathons
                  </p>
                  {events
                    .filter(e => e.event_name.toLowerCase().includes(commandSearchQuery.toLowerCase()) || e.organizer.toLowerCase().includes(commandSearchQuery.toLowerCase()))
                    .slice(0, 5)
                    .map(e => (
                      <div
                        key={e.id}
                        onClick={() => { setIsCommandPaletteOpen(false); openEdit(e); }}
                        className="cursor-pointer text-left text-xs px-2.5 py-2 hover:bg-surface-2 rounded font-semibold transition-colors flex items-center justify-between"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        <span>{e.event_name}</span>
                        <span className="text-[10px] opacity-40 font-mono">{e.status}</span>
                      </div>
                    ))}
                  {events.filter(e => e.event_name.toLowerCase().includes(commandSearchQuery.toLowerCase())).length === 0 && (
                    <p className="text-[11px] text-zinc-400 dark:text-zinc-500 px-2.5 py-1 italic">No matching hackathons found</p>
                  )}
                </div>
              )}

              {/* Matched Board Tasks */}
              {commandSearchQuery.trim() !== '' && (
                <div className="space-y-1">
                  <p className="text-[10px] font-bold text-zinc-400 dark:text-zinc-500 uppercase tracking-wider px-2.5 py-1">
                    Tasks
                  </p>
                  {boardCards
                    .filter(c => c.title.toLowerCase().includes(commandSearchQuery.toLowerCase()) || (c.description && c.description.toLowerCase().includes(commandSearchQuery.toLowerCase())))
                    .slice(0, 5)
                    .map(c => (
                      <div
                        key={c.id}
                        onClick={() => { window.location.href = '/board'; }}
                        className="cursor-pointer text-left text-xs px-2.5 py-2 hover:bg-surface-2 rounded font-semibold transition-colors flex items-center justify-between"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        <span>{c.title}</span>
                        <span className="text-[10px] opacity-40 font-mono capitalize">{c.status}</span>
                      </div>
                    ))}
                  {boardCards.filter(c => c.title.toLowerCase().includes(commandSearchQuery.toLowerCase())).length === 0 && (
                    <p className="text-[11px] text-zinc-400 dark:text-zinc-500 px-2.5 py-1 italic">No matching tasks found</p>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}