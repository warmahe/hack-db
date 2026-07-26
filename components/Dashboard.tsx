// components/Dashboard.tsx
'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { HackathonEvent } from '../types';
import { supabase } from '../lib/supabaseClient';
import EventCard from './EventCard';
import EventModal from './EventModal';
import TodoList from './TodoList';
import {
  Plus, LayoutGrid, List, Search, Sun, Moon,
  Bell, Calendar, Star, CheckCircle, Flame,
} from 'lucide-react';
import { differenceInDays, isPast, parseISO, format } from 'date-fns';

const STATUS_TABS = ['All', 'Needs Research', 'To Apply', 'Applied', 'Idea Submitted', 'Selected', 'Rejected'] as const;

export default function Dashboard() {
  const [events, setEvents] = useState<HackathonEvent[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [search, setSearch] = useState('');
  const [modeFilter, setModeFilter] = useState<'All' | 'Online' | 'Offline' | 'Hybrid'>('All');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<HackathonEvent | null>(null);
  const [mutedEvents, setMutedEvents] = useState<string[]>([]);

  // ── Theme & Muted init ────────────────────────────────────────
  useEffect(() => {
    const saved = localStorage.getItem('wh_theme') as 'light' | 'dark' | null;
    const preferred = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    const initial = saved || preferred;
    setTheme(initial);
    applyTheme(initial);

    const savedMuted = localStorage.getItem('wh_muted_events');
    if (savedMuted) {
      try { setMutedEvents(JSON.parse(savedMuted)); } catch {}
    }

    fetchEvents();
  }, []);

  const applyTheme = (t: 'light' | 'dark') => {
    document.documentElement.classList.toggle('dark', t === 'dark');
  };

  const toggleTheme = () => {
    const next = theme === 'light' ? 'dark' : 'light';
    setTheme(next);
    localStorage.setItem('wh_theme', next);
    applyTheme(next);
  };

  // ── Ctrl+K search focus ───────────────────────────────
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        document.getElementById('search-input')?.focus();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  // ── Data ──────────────────────────────────────────────
  const fetchEvents = async () => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase.from('hackathons').select('*');
      if (error) throw error;
      setEvents(data || []);
    } catch (err) {
      console.error('Error fetching events:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSaveEvent = async (event: HackathonEvent) => {
    try {
      if (event.id) {
        const { error } = await supabase.from('hackathons').update(event).eq('id', event.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('hackathons').insert([event]);
        if (error) throw error;
      }
      setIsModalOpen(false);
      setEditingEvent(null);
      fetchEvents();
    } catch (err) {
      console.error('Error saving event:', err);
    }
  };

  const handleDeleteEvent = async (id: string) => {
    if (!confirm('Remove this hackathon from tracking?')) return;
    try {
      const { error } = await supabase.from('hackathons').delete().eq('id', id);
      if (error) throw error;
      fetchEvents();
    } catch (err) {
      console.error('Error deleting event:', err);
    }
  };

  const handleStatusChange = async (id: string, nextStatus: HackathonEvent['status']) => {
    try {
      const { error } = await supabase.from('hackathons').update({ status: nextStatus }).eq('id', id);
      if (error) throw error;
      fetchEvents();
    } catch (err) {
      console.error('Error updating status:', err);
    }
  };

  const handleTestNotification = async () => {
    if (!('Notification' in window)) {
      alert('Notifications are not supported in your browser.');
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm === 'granted') {
      let reg: ServiceWorkerRegistration | undefined;
      if ('serviceWorker' in navigator) {
        reg = await navigator.serviceWorker.getRegistration();
      }
      alert('Test notification scheduled! Keep this tab open or in the background, you will receive it in 5 seconds.');
      
      setTimeout(() => {
        if (reg && reg.showNotification) {
          reg.showNotification('WorkspaceHub Alert', {
            body: 'This is your test notification!',
            icon: '/favicon.ico',
          });
        } else {
          new Notification('WorkspaceHub Alert', {
            body: 'This is your test notification!',
            icon: '/favicon.ico',
          });
        }
      }, 5000);
    } else {
      alert('Please allow notifications to use this feature.');
    }
  };

  const handleToggleMute = (id: string) => {
    setMutedEvents(prev => {
      const next = prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id];
      localStorage.setItem('wh_muted_events', JSON.stringify(next));
      return next;
    });
  };

  // ── Periodic Real Notifications Check ─────────────────
  useEffect(() => {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    
    const checkAndNotify = async () => {
      let reg: ServiceWorkerRegistration | undefined;
      if ('serviceWorker' in navigator) {
        reg = await navigator.serviceWorker.ready;
      }
      
      const now = new Date();
      events.forEach(e => {
        if (!e.id || mutedEvents.includes(e.id)) return; // Skipped if muted
        if (['Selected', 'Rejected', 'Applied'].includes(e.status)) return;
        
        const dl = parseISO(e.registration_deadline);
        const diff = differenceInDays(dl, now);
        const past = isPast(dl) && !e.registration_deadline.startsWith(now.toISOString().split('T')[0]);
        
        const notifyDays = e.notify_before_days ?? 1;
        if (!past && diff >= 0 && diff <= notifyDays) {
          // It's within the notification window and not muted!
          const title = `Deadline Approaching: ${e.event_name}`;
          const body = `${diff === 0 ? 'Today' : 'In ' + diff + ' days'} is the deadline for ${e.event_name}. Click Stop Notifications on the event to stop these alerts.`;
          
          if (reg && reg.showNotification) {
            reg.showNotification(title, { body, icon: '/favicon.ico' });
          } else {
            new Notification(title, { body, icon: '/favicon.ico' });
          }
        }
      });
    };

    // Check every 30 seconds
    const intervalId = setInterval(checkAndNotify, 30000);
    return () => clearInterval(intervalId);
  }, [events, mutedEvents]);

  // ── Computed ──────────────────────────────────────────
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

  const openAdd = () => { setEditingEvent(null); setIsModalOpen(true); };
  const openEdit = (e: HackathonEvent) => { setEditingEvent(e); setIsModalOpen(true); };

  // ── Render ────────────────────────────────────────────
  return (
    <div style={{ minHeight: '100vh', background: 'var(--surface-1)' }}>

      {/* ── Top Navigation Bar ── */}
      <header
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 30,
          background: 'var(--surface-0)',
          borderBottom: '1px solid var(--border)',
          backdropFilter: 'blur(8px)',
        }}
      >
        <div
          className="flex items-center justify-between gap-4 px-4 sm:px-6"
          style={{ height: '52px', maxWidth: '1280px', margin: '0 auto' }}
        >
          {/* Logo + Name */}
          <div className="flex items-center gap-2.5 shrink-0">
            <div
              style={{
                width: '24px', height: '24px',
                background: '#4f46e5',
                borderRadius: '6px',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}
            >
              <span style={{ color: '#fff', fontSize: '12px', fontWeight: 700 }}>W</span>
            </div>
            <span style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)' }}>
              WorkspaceHub
            </span>
          </div>

          {/* Search — center */}
          <div className="flex-1 hidden sm:flex" style={{ maxWidth: '340px' }}>
            <div className="relative w-full">
              <Search
                size={13}
                className="absolute left-3 top-1/2 -translate-y-1/2"
                style={{ color: 'var(--text-tertiary)' }}
              />
              <input
                id="search-input"
                type="text"
                className="input"
                style={{ paddingLeft: '32px', paddingRight: '48px', fontSize: '13px' }}
                placeholder="Search hackathons…"
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
              <kbd
                className="absolute right-3 top-1/2 -translate-y-1/2"
                style={{
                  fontSize: '10px',
                  fontFamily: 'var(--font-mono)',
                  color: 'var(--text-tertiary)',
                  background: 'var(--surface-2)',
                  border: '1px solid var(--border)',
                  borderRadius: '3px',
                  padding: '1px 5px',
                }}
              >
                ⌘K
              </kbd>
            </div>
          </div>

          {/* Right controls */}
          <div className="flex items-center gap-1.5">
            {/* Urgent bell */}
            {stats.urgent > 0 && (
              <div className="relative btn-icon">
                <Bell size={15} />
                <span
                  style={{
                    position: 'absolute',
                    top: '2px', right: '2px',
                    width: '7px', height: '7px',
                    background: '#ef4444',
                    borderRadius: '50%',
                    border: '1.5px solid var(--surface-0)',
                  }}
                />
              </div>
            )}

            <button onClick={toggleTheme} className="btn-icon" title={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}>
              {theme === 'light' ? <Moon size={15} /> : <Sun size={15} />}
            </button>

            <button onClick={handleTestNotification} className="btn-secondary" style={{ padding: '6px 12px', fontSize: '13px' }} title="Test Notification">
              <Bell size={14} />
              <span className="hidden sm:inline">Test Alert</span>
            </button>

            <button onClick={openAdd} className="btn-primary" style={{ padding: '6px 12px', fontSize: '13px' }}>
              <Plus size={14} />
              <span className="hidden sm:inline">Add hackathon</span>
              <span className="sm:hidden">Add</span>
            </button>
          </div>
        </div>
      </header>

      {/* ── Main content ── */}
      <main style={{ maxWidth: '1280px', margin: '0 auto', padding: '24px 16px' }}>

        {/* Mobile search */}
        <div className="sm:hidden mb-4">
          <div className="relative">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-tertiary)' }} />
            <input
              type="text"
              className="input"
              style={{ paddingLeft: '32px' }}
              placeholder="Search hackathons…"
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
        </div>

        {/* ── Stats row ── */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
          {[
            { label: 'Total tracked', value: stats.total, icon: <Calendar size={14} /> },
            { label: 'Pinned',        value: stats.pinned, icon: <Star size={14} /> },
            { label: 'Active',        value: stats.active, icon: <CheckCircle size={14} /> },
            { label: 'Urgent',        value: stats.urgent, icon: <Flame size={14} />, danger: stats.urgent > 0 },
          ].map(s => (
            <div
              key={s.label}
              className="card px-4 py-3 flex items-center gap-3"
            >
              <span style={{ color: s.danger ? '#ef4444' : 'var(--text-tertiary)' }}>
                {s.icon}
              </span>
              <div>
                <p style={{ fontSize: '20px', fontWeight: 600, color: s.danger && s.value > 0 ? '#ef4444' : 'var(--text-primary)', lineHeight: 1 }}>
                  {s.value}
                </p>
                <p style={{ fontSize: '11px', color: 'var(--text-tertiary)', marginTop: '2px' }}>
                  {s.label}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* ── Urgent deadlines banner ── */}
        {urgentEvents.length > 0 && (
          <div
            className="mb-5 rounded-lg px-4 py-3"
            style={{
              background: '#fef2f2',
              border: '1px solid #fecaca',
              animation: 'slide-up 150ms ease-out',
            }}
          >
            <p style={{ fontSize: '12px', fontWeight: 600, color: '#991b1b', marginBottom: '8px' }}>
              Closing soon — {urgentEvents.length} deadline{urgentEvents.length > 1 ? 's' : ''} within 3 days
            </p>
            <div className="flex flex-wrap gap-2">
              {urgentEvents.map(e => {
                const dl = differenceInDays(parseISO(e.registration_deadline), new Date());
                return (
                  <div
                    key={e.id}
                    className="flex items-center gap-2 px-3 py-1.5 rounded-md"
                    style={{ background: '#fff', border: '1px solid #fecaca' }}
                  >
                    <span style={{ fontSize: '12px', fontWeight: 500, color: '#991b1b' }}>
                      {e.event_name}
                    </span>
                    <span style={{ fontSize: '11px', color: '#dc2626' }}>
                      {dl === 0 ? 'Today' : `${dl}d`}
                    </span>
                    {e.event_url && (
                      <a
                        href={e.event_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ fontSize: '11px', color: '#4f46e5', fontWeight: 500 }}
                      >
                        Apply →
                      </a>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ── Three-column workspace ── */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">

          {/* ── Left: events feed (span 8) ── */}
          <div className="lg:col-span-8 space-y-4">

            {/* Toolbar */}
            <div
              className="card flex flex-col sm:flex-row items-start sm:items-center gap-3 p-3"
            >
              {/* Status filter tabs */}
              <div className="flex-1 w-full min-w-0 flex items-center gap-1 overflow-x-auto scrollbar-none pb-1 sm:pb-0">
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
                        fontSize: '12px',
                        padding: '4px 10px',
                        fontWeight: isActive ? 600 : 400,
                        color: isActive ? '#4f46e5' : 'var(--text-secondary)',
                        background: isActive ? '#eef2ff' : 'transparent',
                        borderRadius: '5px',
                      }}
                    >
                      {tab === 'All' ? 'All' : tab}
                      <span
                        style={{
                          marginLeft: '5px',
                          fontSize: '11px',
                          color: isActive ? '#6366f1' : 'var(--text-tertiary)',
                        }}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Right controls */}
              <div className="flex w-full sm:w-auto items-center justify-between sm:justify-start gap-2 shrink-0">
                <select
                  className="select"
                  style={{ fontSize: '12px', padding: '5px 24px 5px 8px' }}
                  value={modeFilter}
                  onChange={e => setModeFilter(e.target.value as any)}
                >
                  <option value="All">All formats</option>
                  <option value="Online">Online</option>
                  <option value="Offline">Offline</option>
                  <option value="Hybrid">Hybrid</option>
                </select>

                {/* View toggle */}
                <div
                  className="flex items-center rounded-md overflow-hidden"
                  style={{ border: '1px solid var(--border)' }}
                >
                  <button
                    onClick={() => setViewMode('grid')}
                    className="btn-icon"
                    style={{
                      borderRadius: 0,
                      background: viewMode === 'grid' ? 'var(--surface-2)' : 'transparent',
                      color: viewMode === 'grid' ? 'var(--text-primary)' : 'var(--text-tertiary)',
                      padding: '6px 8px',
                    }}
                    title="Grid view"
                  >
                    <LayoutGrid size={14} />
                  </button>
                  <button
                    onClick={() => setViewMode('list')}
                    className="btn-icon"
                    style={{
                      borderRadius: 0,
                      background: viewMode === 'list' ? 'var(--surface-2)' : 'transparent',
                      color: viewMode === 'list' ? 'var(--text-primary)' : 'var(--text-tertiary)',
                      padding: '6px 8px',
                      borderLeft: '1px solid var(--border)',
                    }}
                    title="List view"
                  >
                    <List size={14} />
                  </button>
                </div>
              </div>
            </div>

            {/* Events list / grid */}
            {isLoading ? (
              <div className="flex items-center justify-center py-20">
                <div
                  className="animate-spin rounded-full"
                  style={{
                    width: '24px', height: '24px',
                    border: '2px solid var(--border)',
                    borderTopColor: '#4f46e5',
                  }}
                />
              </div>
            ) : processedEvents.length === 0 ? (
              <div
                className="card flex flex-col items-center justify-center py-16 text-center"
                style={{ borderStyle: 'dashed' }}
              >
                <p style={{ fontSize: '14px', fontWeight: 500, color: 'var(--text-secondary)' }}>
                  {search || statusFilter !== 'All' || modeFilter !== 'All'
                    ? 'No results match your filters'
                    : 'No hackathons tracked yet'
                  }
                </p>
                <p style={{ fontSize: '13px', color: 'var(--text-tertiary)', marginTop: '4px' }}>
                  {search || statusFilter !== 'All' || modeFilter !== 'All'
                    ? 'Try adjusting your search or filters'
                    : 'Add your first hackathon to get started'
                  }
                </p>
                {!search && statusFilter === 'All' && modeFilter === 'All' && (
                  <button onClick={openAdd} className="btn-primary mt-4" style={{ fontSize: '13px' }}>
                    <Plus size={14} />
                    Add hackathon
                  </button>
                )}
              </div>
            ) : viewMode === 'list' ? (
              <div className="space-y-2" style={{ animation: 'fade-in 120ms ease-out' }}>
                {processedEvents.map(event => (
                  <EventCard
                    key={event.id}
                    event={{...event, mute_notifications: event.id ? mutedEvents.includes(event.id) : false}}
                    onEdit={openEdit}
                    onDelete={handleDeleteEvent}
                    onStatusChange={handleStatusChange}
                    onToggleMute={handleToggleMute}
                    layout="list"
                  />
                ))}
              </div>
            ) : (
              <div
                className="grid gap-3"
                style={{
                  gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))',
                  animation: 'fade-in 120ms ease-out',
                }}
              >
                {processedEvents.map(event => (
                  <EventCard
                    key={event.id}
                    event={{...event, mute_notifications: event.id ? mutedEvents.includes(event.id) : false}}
                    onEdit={openEdit}
                    onDelete={handleDeleteEvent}
                    onStatusChange={handleStatusChange}
                    onToggleMute={handleToggleMute}
                    layout="grid"
                  />
                ))}
              </div>
            )}
          </div>

          {/* ── Right: upcoming deadlines only ── */}
          <div className="lg:col-span-4 lg:sticky lg:top-20">
            {events.filter(e => {
              const d = differenceInDays(parseISO(e.registration_deadline), new Date());
              const past = isPast(parseISO(e.registration_deadline)) && !e.registration_deadline.startsWith(new Date().toISOString().split('T')[0]);
              return !past && d >= 0 && d <= 14;
            }).length > 0 ? (
              <div className="card p-4">
                <h4 className="text-xs font-semibold mb-3" style={{ color: 'var(--text-secondary)' }}>
                  Upcoming deadlines
                </h4>
                <div className="space-y-2.5">
                  {events
                    .filter(e => {
                      const d = differenceInDays(parseISO(e.registration_deadline), new Date());
                      const past = isPast(parseISO(e.registration_deadline)) && !e.registration_deadline.startsWith(new Date().toISOString().split('T')[0]);
                      return !past && d >= 0 && d <= 14;
                    })
                    .sort((a, b) => new Date(a.registration_deadline).getTime() - new Date(b.registration_deadline).getTime())
                    .slice(0, 7)
                    .map(e => {
                      const d = differenceInDays(parseISO(e.registration_deadline), new Date());
                      return (
                        <div key={e.id} className="flex items-center gap-2">
                          <span
                            style={{
                              flexShrink: 0,
                              width: '6px', height: '6px',
                              borderRadius: '50%',
                              background: d <= 3 ? '#ef4444' : d <= 7 ? '#f59e0b' : 'var(--border-strong)',
                            }}
                          />
                          <span className="text-xs truncate flex-1" style={{ color: 'var(--text-primary)' }}>
                            {e.event_name}
                          </span>
                          <span
                            className="text-xs shrink-0 font-medium"
                            style={{ color: d <= 3 ? '#dc2626' : 'var(--text-tertiary)' }}
                          >
                            {d === 0 ? 'Today' : `${d}d`}
                          </span>
                        </div>
                      );
                    })
                  }
                </div>
              </div>
            ) : (
              <div className="card p-4 text-center">
                <p style={{ fontSize: '12px', color: 'var(--text-tertiary)' }}>No deadlines in the next 2 weeks</p>
              </div>
            )}
          </div>
        </div>

        {/* ── Daily Focus — full-width section ── */}
        <div
          style={{
            marginTop: '40px',
            paddingTop: '32px',
            borderTop: '1px solid var(--border)',
          }}
        >
          <TodoList />
        </div>
      </main>

      {/* ── Mobile FAB ── */}
      <button
        onClick={openAdd}
        className="sm:hidden fixed bottom-5 right-5 z-40 btn-primary"
        style={{
          width: '48px',
          height: '48px',
          borderRadius: '50%',
          padding: 0,
          justifyContent: 'center',
          boxShadow: '0 4px 16px rgba(79,70,229,0.4)',
        }}
      >
        <Plus size={20} />
      </button>

      {/* ── Modal ── */}
      <EventModal
        isOpen={isModalOpen}
        onClose={() => { setIsModalOpen(false); setEditingEvent(null); }}
        onSave={handleSaveEvent}
        eventToEdit={editingEvent}
      />
    </div>
  );
}