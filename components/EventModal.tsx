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
  const [form, setForm] = useState<HackathonEvent>(INITIAL_FORM);
  const [scrapeUrl, setScrapeUrl] = useState('');
  const [isScraping, setIsScraping] = useState(false);
  const [scrapeError, setScrapeError] = useState<string | null>(null);
  const [notifStatus, setNotifStatus] = useState('default');
  const firstInputRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (eventToEdit) {
      setForm({
        ...eventToEdit,
        event_url: eventToEdit.event_url || '',
        currency: eventToEdit.currency || 'USD',
        custom_dates: eventToEdit.custom_dates || [],
        notify_before_days: eventToEdit.notify_before_days ?? 1,
        is_pinned: eventToEdit.is_pinned || false,
        prize_details: eventToEdit.prize_details || '',
      });
      setScrapeUrl(eventToEdit.event_url || '');
    } else {
      setForm(INITIAL_FORM);
      setScrapeUrl('');
    }
    setScrapeError(null);

    if (typeof window !== 'undefined' && 'Notification' in window) {
      setNotifStatus(Notification.permission);
    }

    // Focus first input after animation
    setTimeout(() => firstInputRef.current?.focus(), 50);
  }, [isOpen, eventToEdit]);

  // Close on Escape
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    if (isOpen) window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const update = (patch: Partial<HackathonEvent>) => setForm(prev => ({ ...prev, ...patch }));

  const handleAutoScrape = async () => {
    if (!scrapeUrl) { setScrapeError('Enter a URL to autofill.'); return; }
    setScrapeError(null);
    setIsScraping(true);
    try {
      const res = await fetch('/api/scrape', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: scrapeUrl }),
      });
      const parsed = await res.json();
      if (!res.ok || !parsed.success) throw new Error(parsed.error || 'Could not parse page. Fill manually.');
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
    } catch (err: any) {
      setScrapeError(err.message || 'An error occurred.');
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
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(2px)', animation: 'fade-in 120ms ease-out' }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        className="w-full flex flex-col"
        style={{
          maxWidth: '680px',
          maxHeight: '90vh',
          background: 'var(--surface-0)',
          border: '1px solid var(--border)',
          borderRadius: '10px',
          boxShadow: '0 20px 60px rgba(0,0,0,0.15)',
          animation: 'modal-in 150ms ease-out',
          overflow: 'hidden',
        }}
      >
        {/* ── Modal Header ── */}
        <div
          className="flex items-center justify-between px-5 py-4 shrink-0"
          style={{ borderBottom: '1px solid var(--border)' }}
        >
          <div className="flex items-center gap-3">
            <h2 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
              {eventToEdit ? 'Edit Hackathon' : 'Track Hackathon'}
            </h2>

            {/* Pin toggle */}
            <button
              type="button"
              onClick={() => update({ is_pinned: !form.is_pinned })}
              className="btn-ghost"
              style={{
                fontSize: '12px',
                padding: '4px 8px',
                color: form.is_pinned ? '#d97706' : 'var(--text-tertiary)',
              }}
            >
              <Star
                size={13}
                className={form.is_pinned ? 'fill-amber-400 text-amber-400' : ''}
              />
              {form.is_pinned ? 'Pinned' : 'Pin'}
            </button>
          </div>

          <button onClick={onClose} className="btn-icon">
            <X size={16} />
          </button>
        </div>

        {/* ── Scrollable Body ── */}
        <form
          onSubmit={(e) => { e.preventDefault(); onSave(form); }}
          ref={formRef}
          className="flex-1 overflow-y-auto px-5 py-4 space-y-5"
        >

          {/* ── Autofill section (new events only) ── */}
          {!eventToEdit && (
            <section>
              <p className="label">Autofill from URL</p>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Link size={13} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-tertiary)' }} />
                  <input
                    type="url"
                    className="input"
                    style={{ paddingLeft: '32px' }}
                    placeholder="Paste Devpost, Devfolio, Unstop, Luma…"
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
                  style={{ padding: '7px 14px', opacity: isScraping ? 0.7 : 1 }}
                >
                  {isScraping
                    ? <Loader2 size={13} className="animate-spin" />
                    : <Zap size={13} />
                  }
                  {isScraping ? 'Parsing…' : 'Autofill'}
                </button>
              </div>
              {scrapeError && (
                <p className="text-xs mt-1.5" style={{ color: '#ef4444' }}>{scrapeError}</p>
              )}
            </section>
          )}

          {/* ── Divider ── */}
          {!eventToEdit && <hr className="divider" />}

          {/* ── Core details ── */}
          <section className="space-y-3">
            <div>
              <label className="label">Event name *</label>
              <input
                ref={firstInputRef}
                type="text"
                required
                className="input"
                placeholder="e.g. Smart India Hackathon 2025"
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
                <label className="label">Format</label>
                <select
                  className="select w-full"
                  value={form.event_mode}
                  onChange={e => update({ event_mode: e.target.value as any })}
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
                  Registration deadline *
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
                <label className="label">Status</label>
                <select
                  className="select w-full"
                  value={form.status}
                  onChange={e => update({ status: e.target.value as any })}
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
                placeholder="https://devpost.com/…"
                value={form.event_url || ''}
                onChange={e => update({ event_url: e.target.value })}
              />
            </div>
          </section>

          <hr className="divider" />

          {/* ── Financials ── */}
          <section>
            <p className="text-xs font-medium mb-3" style={{ color: 'var(--text-secondary)' }}>
              Financials
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="label">Currency</label>
                <select
                  className="select w-full"
                  value={form.currency || 'USD'}
                  onChange={e => update({ currency: e.target.value as any })}
                >
                  <option value="USD">USD ($)</option>
                  <option value="INR">INR (₹)</option>
                </select>
              </div>
              <div>
                <label className="label">Entry fee</label>
                <input
                  type="number"
                  min="0"
                  className="input"
                  value={form.fee}
                  onChange={e => update({ fee: parseFloat(e.target.value) || 0 })}
                />
              </div>
              <div>
                <label className="label">Prize pool</label>
                <input
                  type="text"
                  className="input"
                  placeholder="e.g. $10,000"
                  value={form.prize_details || ''}
                  onChange={e => update({ prize_details: e.target.value })}
                />
              </div>
            </div>
          </section>

          <hr className="divider" />

          {/* ── Milestones ── */}
          <section>
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Milestones & rounds
              </p>
              <button
                type="button"
                onClick={addMilestone}
                className="btn-ghost"
                style={{ fontSize: '12px', padding: '4px 8px' }}
              >
                <Plus size={13} />
                Add date
              </button>
            </div>

            {!form.custom_dates?.length ? (
              <p className="text-xs" style={{ color: 'var(--text-tertiary)' }}>
                No milestones added yet.
              </p>
            ) : (
              <div className="space-y-2">
                {form.custom_dates.map((m, i) => (
                  <div key={m.id} className="flex items-center gap-2">
                    <input
                      type="text"
                      required
                      className="input flex-1"
                      placeholder="Label, e.g. Round 2 Results"
                      value={m.label}
                      onChange={e => updateMilestone(i, 'label', e.target.value)}
                    />
                    <input
                      type="date"
                      required
                      className="input"
                      style={{ width: '140px' }}
                      value={m.date}
                      onChange={e => updateMilestone(i, 'date', e.target.value)}
                    />
                    {m.date && (
                      <span className="text-xs shrink-0" style={{ color: 'var(--text-tertiary)' }}>
                        {formatDisplay(m.date)}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => removeMilestone(i)}
                      className="btn-icon shrink-0"
                      style={{ color: '#ef4444' }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          <hr className="divider" />

          {/* ── Notes ── */}
          <section>
            <label className="label">Notes</label>
            <textarea
              rows={3}
              className="input"
              style={{ resize: 'vertical', minHeight: '72px' }}
              placeholder="Team members, tech stack, ideas, requirements…"
              value={form.my_notes || ''}
              onChange={e => update({ my_notes: e.target.value })}
            />
          </section>

          <hr className="divider" />

          {/* ── Reminders ── */}
          <section>
            <div className="flex items-center gap-2 mb-3">
              <Bell size={14} style={{ color: 'var(--text-tertiary)' }} />
              <p className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Reminders
              </p>
              <span
                className="text-xs ml-auto"
                style={{ color: notifStatus === 'granted' ? '#10b981' : 'var(--text-tertiary)' }}
              >
                {notifStatus === 'granted' ? 'Enabled' : notifStatus === 'denied' ? 'Blocked by browser' : 'Not enabled'}
              </span>
            </div>

            {notifStatus !== 'granted' ? (
              <button
                type="button"
                onClick={requestNotif}
                className="btn-secondary w-full justify-center"
                style={{ fontSize: '12px' }}
              >
                Enable browser notifications
              </button>
            ) : (
              <select
                className="select w-full"
                style={{ maxWidth: '240px' }}
                value={form.notify_before_days}
                onChange={e => update({ notify_before_days: parseInt(e.target.value) })}
              >
                <option value={0}>On deadline day</option>
                <option value={1}>1 day before</option>
                <option value={2}>2 days before</option>
                <option value={3}>3 days before</option>
              </select>
            )}
          </section>
        </form>

        {/* ── Footer ── */}
        <div
          className="flex items-center justify-end gap-2 px-5 py-4 shrink-0"
          style={{ borderTop: '1px solid var(--border)' }}
        >
          <button type="button" onClick={onClose} className="btn-ghost">
            Cancel
          </button>
          <button
            type="button"
            onClick={() => formRef.current?.requestSubmit()}
            className="btn-primary"
          >
            {eventToEdit ? 'Save changes' : 'Add hackathon'}
          </button>
        </div>
      </div>
    </div>
  );
}