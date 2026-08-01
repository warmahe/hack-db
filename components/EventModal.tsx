// components/EventModal.tsx
'use client';

import React, { useState, useEffect, useRef } from 'react';
import { HackathonEvent, CustomDate } from '../types';
import { X, Plus, Trash2, Bell, Star, Zap, Loader2, Link } from 'lucide-react';
import { parseISO, format } from 'date-fns';

interface EventModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (event: HackathonEvent) => void;
  eventToEdit?: HackathonEvent | null;
}

const INITIAL_FORM: HackathonEvent = {
  event_name: '',
  event_mode: 'Online',
  organizer: '',
  registration_deadline: '',
  event_url: '',
  currency: 'USD',
  fee: 0,
  my_notes: '',
  status: 'Needs Research',
  custom_dates: [],
  notify_before_days: 1,
  is_pinned: false,
  prize_details: '',
};

function formatDisplay(dateStr: string): string {
  if (!dateStr) return '';
  try {
    const d = parseISO(dateStr);
    if (isNaN(d.getTime())) return '';
    return format(d, 'dd/MM/yyyy');
  } catch { return ''; }
}

export default function EventModal({ isOpen, onClose, onSave, eventToEdit }: EventModalProps) {
  // Use state initializer to perform form setup only when modal mounts/remounts.
  // The component is re-mounted by using key={isOpen ? id : 'closed'} at the parent.
  const [form, setForm] = useState<HackathonEvent>(() => {
    if (eventToEdit) {
      return {
        ...eventToEdit,
        event_url: eventToEdit.event_url || '',
        currency: eventToEdit.currency || 'USD',
        custom_dates: eventToEdit.custom_dates || [],
        notify_before_days: eventToEdit.notify_before_days ?? 1,
        is_pinned: eventToEdit.is_pinned || false,
        prize_details: eventToEdit.prize_details || '',
      };
    }
    return INITIAL_FORM;
  });

  const [scrapeUrl, setScrapeUrl] = useState(() => eventToEdit?.event_url || '');
  const [isScraping, setIsScraping] = useState(false);
  const [scrapeError, setScrapeError] = useState<string | null>(null);
  const [notifStatus, setNotifStatus] = useState(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      return Notification.permission;
    }
    return 'default';
  });
  const firstInputRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  // Focus first input on open
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => firstInputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  // Close modal on Escape keypress
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const update = (patch: Partial<HackathonEvent>) => setForm(prev => ({ ...prev, ...patch }));

  const handleAutoScrape = async () => {
    if (!scrapeUrl) {
      setScrapeError('Enter a URL to autofill.');
      return;
    }
    setScrapeError(null);
    setIsScraping(true);
    try {
      const res = await fetch('/api/scrape', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: scrapeUrl }),
      });
      const parsed = await res.json();
      if (!res.ok || !parsed.success) {
        throw new Error(parsed.error || 'Could not parse page. Fill manually.');
      }
      const d = parsed.data;
      setForm(prev => ({
        ...prev,
        event_name:            d.event_name            || prev.event_name,
        organizer:             d.organizer             || prev.organizer,
        registration_deadline: d.registration_deadline || prev.registration_deadline,
        event_mode:            d.event_mode            || prev.event_mode,
        currency:              d.currency              || prev.currency,
        fee:                   d.fee !== undefined      ? d.fee : prev.fee,
        prize_details:         d.prize_details         || prev.prize_details,
        my_notes:              d.my_notes              || prev.my_notes,
        custom_dates:          d.custom_dates?.length  ? d.custom_dates : prev.custom_dates,
        event_url:             scrapeUrl,
      }));
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'An error occurred.';
      setScrapeError(msg);
    } finally {
      setIsScraping(false);
    }
  };

  const addMilestone = () => {
    const next: CustomDate = { id: Date.now().toString(36), label: '', date: '' };
    update({ custom_dates: [...(form.custom_dates || []), next] });
  };

  const updateMilestone = (i: number, key: 'label' | 'date', value: string) => {
    const arr = [...(form.custom_dates || [])];
    arr[i] = { ...arr[i], [key]: value };
    update({ custom_dates: arr });
  };

  const removeMilestone = (i: number) => {
    update({ custom_dates: (form.custom_dates || []).filter((_, idx) => idx !== i) });
  };

  const requestNotif = async () => {
    if (!('Notification' in window)) return;
    const perm = await Notification.requestPermission();
    setNotifStatus(perm);
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]"
      style={{ animation: 'fade-in 120ms ease-out' }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        className="w-full flex flex-col max-h-[90vh] bg-surface-0 border rounded shadow-xl overflow-hidden"
        style={{
          maxWidth: '620px',
          borderColor: 'var(--border)',
          animation: 'modal-in 150ms ease-out',
        }}
      >
        {/* ── Modal Header ── */}
        <div
          className="flex items-center justify-between px-5 py-4 border-b shrink-0"
          style={{ borderColor: 'var(--border)' }}
        >
          <div className="flex items-center gap-3">
            <h2 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
              {eventToEdit ? 'Edit Hackathon Tracking' : 'Track New Hackathon'}
            </h2>

            {/* Pin toggle */}
            <button
              type="button"
              onClick={() => update({ is_pinned: !form.is_pinned })}
              className="btn-ghost"
              style={{
                fontSize: '11px',
                padding: '4px 8px',
                color: form.is_pinned ? '#d97706' : 'var(--text-tertiary)',
              }}
            >
              <Star
                size={12}
                className={form.is_pinned ? 'fill-amber-500 text-amber-500 mr-1' : 'mr-1'}
              />
              {form.is_pinned ? 'Pinned' : 'Pin'}
            </button>
          </div>

          <button onClick={onClose} className="btn-icon">
            <X size={15} />
          </button>
        </div>

        {/* ── Scrollable Form Body ── */}
        <form
          onSubmit={(e) => { e.preventDefault(); onSave(form); }}
          ref={formRef}
          className="flex-1 overflow-y-auto px-5 py-4 space-y-4"
        >
          {/* Autofill input (for new events only) */}
          {!eventToEdit && (
            <section className="space-y-1.5">
              <p className="label">Autofill details from site URL</p>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Link size={13} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-tertiary)' }} />
                  <input
                    type="url"
                    className="input"
                    style={{ paddingLeft: '32px' }}
                    placeholder="Paste Devpost, Devfolio, Unstop, or Luma link..."
                    value={scrapeUrl}
                    onChange={e => setScrapeUrl(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); handleAutoScrape(); } }}
                  />
                </div>
                <button
                  type="button"
                  onClick={handleAutoScrape}
                  disabled={isScraping}
                  className="btn-primary shrink-0"
                  style={{ padding: '6px 12px', opacity: isScraping ? 0.7 : 1 }}
                >
                  {isScraping ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : (
                    <Zap size={13} />
                  )}
                  <span>{isScraping ? 'Parsing...' : 'Autofill'}</span>
                </button>
              </div>
              {scrapeError && (
                <p className="text-[11px] font-medium" style={{ color: '#ef4444' }}>{scrapeError}</p>
              )}
            </section>
          )}

          {!eventToEdit && <hr className="divider" />}

          {/* Form Fields */}
          <section className="space-y-3">
            <div>
              <label className="label">Event Name *</label>
              <input
                ref={firstInputRef}
                type="text"
                required
                className="input"
                placeholder="e.g. Smart India Hackathon 2026"
                value={form.event_name}
                onChange={e => update({ event_name: e.target.value })}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="label">Organizer *</label>
                <input
                  type="text"
                  required
                  className="input"
                  placeholder="e.g. Major League Hacking"
                  value={form.organizer}
                  onChange={e => update({ organizer: e.target.value })}
                />
              </div>
              <div>
                <label className="label">Format Mode</label>
                <select
                  className="select w-full"
                  value={form.event_mode}
                  onChange={e => update({ event_mode: e.target.value as HackathonEvent['event_mode'] })}
                >
                  <option value="Online">Online</option>
                  <option value="Offline">Offline</option>
                  <option value="Hybrid">Hybrid</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="label">
                  Registration Deadline *
                  {form.registration_deadline && (
                    <span className="ml-2 font-normal" style={{ color: 'var(--text-tertiary)' }}>
                      ({formatDisplay(form.registration_deadline)})
                    </span>
                  )}
                </label>
                <input
                  type="date"
                  required
                  className="input"
                  value={form.registration_deadline}
                  onChange={e => update({ registration_deadline: e.target.value })}
                />
              </div>
              <div>
                <label className="label">Dashboard Stage</label>
                <select
                  className="select w-full"
                  value={form.status}
                  onChange={e => update({ status: e.target.value as HackathonEvent['status'] })}
                >
                  <option value="Needs Research">Needs Research</option>
                  <option value="To Apply">To Apply</option>
                  <option value="Applied">Applied</option>
                  <option value="Idea Submitted">Idea Submitted</option>
                  <option value="Selected">Selected</option>
                  <option value="Rejected">Rejected</option>
                </select>
              </div>
            </div>

            <div>
              <label className="label">Website URL</label>
              <input
                type="url"
                className="input"
                placeholder="https://devpost.com/your-hackathon"
                value={form.event_url || ''}
                onChange={e => update({ event_url: e.target.value })}
              />
            </div>
          </section>

          <hr className="divider" />

          {/* Financials */}
          <section className="space-y-3">
            <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
              Financials & Incentives
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="label">Currency</label>
                <select
                  className="select w-full"
                  value={form.currency || 'USD'}
                  onChange={e => update({ currency: e.target.value as 'USD' | 'INR' })}
                >
                  <option value="USD">USD ($)</option>
                  <option value="INR">INR (₹)</option>
                </select>
              </div>
              <div>
                <label className="label">Registration Fee</label>
                <input
                  type="number"
                  min="0"
                  className="input"
                  value={form.fee}
                  onChange={e => update({ fee: parseFloat(e.target.value) || 0 })}
                />
              </div>
              <div>
                <label className="label">Prize Pool / Award</label>
                <input
                  type="text"
                  className="input"
                  placeholder="e.g. $10,000 Cash"
                  value={form.prize_details || ''}
                  onChange={e => update({ prize_details: e.target.value })}
                />
              </div>
            </div>
          </section>

          <hr className="divider" />

          {/* Milestones */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
                Additional Milestones & Rounds
              </p>
              <button
                type="button"
                onClick={addMilestone}
                className="btn-ghost"
                style={{ fontSize: '11px', padding: '3px 6px' }}
              >
                <Plus size={12} />
                <span>Add milestone</span>
              </button>
            </div>

            {!form.custom_dates?.length ? (
              <p className="text-[11px] italic" style={{ color: 'var(--text-tertiary)' }}>
                No custom milestones defined yet.
              </p>
            ) : (
              <div className="space-y-2">
                {form.custom_dates.map((m, i) => (
                  <div key={m.id} className="flex items-center gap-2">
                    <input
                      type="text"
                      required
                      className="input flex-1"
                      placeholder="e.g. Round 1 Results"
                      value={m.label}
                      onChange={e => updateMilestone(i, 'label', e.target.value)}
                    />
                    <input
                      type="date"
                      required
                      className="input"
                      style={{ width: '130px' }}
                      value={m.date}
                      onChange={e => updateMilestone(i, 'date', e.target.value)}
                    />
                    {m.date && (
                      <span className="text-[10px] shrink-0 font-mono text-stone-400">
                        {formatDisplay(m.date)}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => removeMilestone(i)}
                      className="btn-icon text-red-500 w-7 h-7"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          <hr className="divider" />

          {/* Personal Notes */}
          <section>
            <label className="label">My Personal Notes</label>
            <textarea
              rows={2}
              className="input text-xs"
              style={{ resize: 'vertical', minHeight: '56px' }}
              placeholder="Jot down team info, tech stack idea, submission requirements, etc."
              value={form.my_notes || ''}
              onChange={e => update({ my_notes: e.target.value })}
            />
          </section>

          <hr className="divider" />

          {/* Notifications Reminders */}
          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider flex items-center gap-1" style={{ color: 'var(--text-secondary)' }}>
                <Bell size={12} /> Deadline Reminders
              </span>
              <span
                className="text-[10px] font-semibold"
                style={{ color: notifStatus === 'granted' ? '#10b981' : 'var(--text-tertiary)' }}
              >
                {notifStatus === 'granted' ? 'Notifications active' : notifStatus === 'denied' ? 'Alerts blocked by browser' : 'Inactive'}
              </span>
            </div>

            {notifStatus !== 'granted' ? (
              <button
                type="button"
                onClick={requestNotif}
                className="btn-secondary w-full justify-center text-xs py-1.5"
              >
                Request browser alert permissions
              </button>
            ) : (
              <div className="flex items-center gap-2 text-xs">
                <span style={{ color: 'var(--text-secondary)' }}>Notify me:</span>
                <select
                  className="select py-1 text-xs"
                  style={{ maxWidth: '180px', padding: '3px 24px 3px 6px' }}
                  value={form.notify_before_days}
                  onChange={e => update({ notify_before_days: parseInt(e.target.value, 10) })}
                >
                  <option value={0}>On the deadline day</option>
                  <option value={1}>1 day before</option>
                  <option value={2}>2 days before</option>
                  <option value={3}>3 days before</option>
                </select>
              </div>
            )}
          </section>
        </form>

        {/* ── Footer ── */}
        <div
          className="flex items-center justify-end gap-2 px-5 py-4 border-t shrink-0"
          style={{ borderTop: '1px solid var(--border)' }}
        >
          <button type="button" onClick={onClose} className="btn-ghost py-1.5">
            Cancel
          </button>
          <button
            type="button"
            onClick={() => formRef.current?.requestSubmit()}
            className="btn-primary py-1.5"
          >
            {eventToEdit ? 'Save Changes' : 'Track Hackathon'}
          </button>
        </div>
      </div>
    </div>
  );
}