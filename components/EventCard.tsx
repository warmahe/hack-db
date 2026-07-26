// components/EventCard.tsx
'use client';

import React from 'react';
import { HackathonEvent } from '../types';
import { ExternalLink, Pencil, Trash2, Star, Calendar, MapPin, Globe, Trophy, Clock, Bell, BellOff } from 'lucide-react';
import { differenceInDays, isPast, parseISO, format } from 'date-fns';

interface EventCardProps {
  event: HackathonEvent;
  onEdit: (event: HackathonEvent) => void;
  onDelete: (id: string) => void;
  onStatusChange: (id: string, status: HackathonEvent['status']) => void;
  onToggleMute?: (id: string) => void;
  layout: 'grid' | 'list';
}

// Status config — one accent per status, muted palette
const STATUS_CONFIG: Record<HackathonEvent['status'], {
  label: string;
  color: string; // text color
  bg: string;    // bg color
  border: string; // left border
}> = {
  'Needs Research': { label: 'Research', color: '#92400e', bg: '#fef3c7', border: '#f59e0b' },
  'To Apply':       { label: 'To Apply',  color: '#1e40af', bg: '#eff6ff', border: '#3b82f6' },
  'Applied':        { label: 'Applied',   color: '#5b21b6', bg: '#f5f3ff', border: '#8b5cf6' },
  'Idea Submitted': { label: 'Submitted', color: '#9d174d', bg: '#fdf2f8', border: '#ec4899' },
  'Selected':       { label: 'Selected',  color: '#065f46', bg: '#ecfdf5', border: '#10b981' },
  'Rejected':       { label: 'Rejected',  color: '#991b1b', bg: '#fef2f2', border: '#ef4444' },
};

const DARK_STATUS_CONFIG: Record<HackathonEvent['status'], {
  color: string; bg: string;
}> = {
  'Needs Research': { color: '#fcd34d', bg: '#1c1407' },
  'To Apply':       { color: '#93c5fd', bg: '#0c1a2e' },
  'Applied':        { color: '#c4b5fd', bg: '#160d2e' },
  'Idea Submitted': { color: '#f9a8d4', bg: '#1e0a17' },
  'Selected':       { color: '#6ee7b7', bg: '#052e1a' },
  'Rejected':       { color: '#fca5a5', bg: '#1c0a0a' },
};

function formatDate(dateString: string): string {
  if (!dateString) return '—';
  try {
    const d = parseISO(dateString);
    if (isNaN(d.getTime())) return dateString;
    return format(d, 'dd/MM/yyyy');
  } catch {
    return dateString;
  }
}

export default function EventCard({ event, onEdit, onDelete, onStatusChange, onToggleMute, layout }: EventCardProps) {
  const deadlineDate = parseISO(event.registration_deadline);
  const daysLeft = differenceInDays(deadlineDate, new Date());
  const hasPassed = isPast(deadlineDate) && !event.registration_deadline.startsWith(new Date().toISOString().split('T')[0]);
  const isUrgent = !hasPassed && daysLeft <= 3 && daysLeft >= 0;
  const isDimmed = hasPassed && !['Applied', 'Idea Submitted', 'Selected'].includes(event.status);

  const sc = STATUS_CONFIG[event.status];

  const statusBadge = (
    <span
      className="badge"
      style={{ color: sc.color, background: sc.bg, borderColor: sc.bg }}
    >
      {sc.label}
    </span>
  );

  const urgencyBadge = isUrgent ? (
    <span className="badge" style={{ color: '#dc2626', background: '#fef2f2', borderColor: '#fecaca' }}>
      <Clock size={11} className="mr-1" />
      {daysLeft === 0 ? 'Today' : `${daysLeft}d left`}
    </span>
  ) : hasPassed ? (
    <span className="badge" style={{ color: '#6b7280', background: 'var(--surface-2)', borderColor: 'var(--border)' }}>
      Ended
    </span>
  ) : null;

  const actions = (
    <div className="flex items-center gap-1">
      {event.event_url && (
        <a
          href={event.event_url}
          target="_blank"
          rel="noopener noreferrer"
          className="btn-icon"
          title="Open website"
        >
          <ExternalLink size={15} />
        </a>
      )}
      <button
        onClick={() => onEdit(event)}
        className="btn-icon"
        title="Edit"
      >
        <Pencil size={15} />
      </button>
      {onToggleMute && (
        <button
          onClick={() => onToggleMute(event.id!)}
          className="btn-icon"
          title={event.mute_notifications ? "Unmute Notifications" : "Stop Notifications"}
        >
          {event.mute_notifications ? <BellOff size={15} style={{ color: '#ef4444' }} /> : <Bell size={15} />}
        </button>
      )}
      <button
        onClick={() => onDelete(event.id!)}
        className="btn-icon"
        title="Delete"
        style={{ color: '#ef4444' }}
      >
        <Trash2 size={15} />
      </button>
    </div>
  );

  const statusSelect = (
    <select
      value={event.status}
      onChange={(e) => onStatusChange(event.id!, e.target.value as HackathonEvent['status'])}
      className="select"
      style={{ fontSize: '12px', padding: '4px 24px 4px 8px' }}
    >
      <option value="Needs Research">Needs Research</option>
      <option value="To Apply">To Apply</option>
      <option value="Applied">Applied</option>
      <option value="Idea Submitted">Idea Submitted</option>
      <option value="Selected">Selected</option>
      <option value="Rejected">Rejected</option>
    </select>
  );

  // ── LIST LAYOUT ──────────────────────────────────────
  if (layout === 'list') {
    return (
      <div
        className={`card flex flex-col sm:flex-row items-start sm:items-center gap-4 px-4 py-3 ${isDimmed ? 'opacity-40' : ''}`}
        style={{ borderLeft: `3px solid ${sc.border}` }}
      >
        {/* Pin */}
        {event.is_pinned && (
          <Star size={14} className="shrink-0 text-amber-400 fill-amber-400" />
        )}

        {/* Main info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-0.5">
            <span className="text-sm font-medium truncate" style={{ color: 'var(--text-primary)' }}>
              {event.event_name}
            </span>
            {statusBadge}
            {urgencyBadge}
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              {event.organizer}
            </span>
            <span className="flex items-center gap-1 text-xs" style={{ color: 'var(--text-tertiary)' }}>
              {event.event_mode === 'Online'
                ? <Globe size={12} />
                : <MapPin size={12} />
              }
              {event.event_mode}
            </span>
            <span className="flex items-center gap-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
              <Calendar size={12} />
              {formatDate(event.registration_deadline)}
            </span>
            {event.fee === 0 ? (
              <span className="text-xs text-emerald-600 dark:text-emerald-400">Free</span>
            ) : (
              <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                {event.currency === 'INR' ? '₹' : '$'}{event.fee}
              </span>
            )}
          </div>
        </div>

        {/* Controls */}
        <div className="flex items-center justify-between w-full sm:w-auto sm:justify-start gap-2 shrink-0 mt-2 sm:mt-0">
          {statusSelect}
          {actions}
        </div>
      </div>
    );
  }

  // ── GRID LAYOUT ──────────────────────────────────────
  return (
    <div
      className={`card flex flex-col h-full ${isDimmed ? 'opacity-40' : ''}`}
      style={{ borderTop: `2px solid ${sc.border}` }}
    >
      {/* Card Header */}
      <div className="p-4 flex-1 space-y-3">
        {/* Tags row */}
        <div className="flex items-center gap-2 flex-wrap">
          {statusBadge}
          {urgencyBadge}
          {event.is_pinned && (
            <Star size={13} className="text-amber-400 fill-amber-400" />
          )}
        </div>

        {/* Title */}
        <div>
          <h3 className="text-sm font-semibold leading-snug" style={{ color: 'var(--text-primary)' }}>
            {event.event_name}
          </h3>
          <p className="text-xs mt-0.5 flex items-center gap-1.5" style={{ color: 'var(--text-secondary)' }}>
            {event.organizer}
            <span style={{ color: 'var(--border-strong)' }}>·</span>
            <span className="flex items-center gap-0.5">
              {event.event_mode === 'Online'
                ? <Globe size={11} />
                : <MapPin size={11} />
              }
              {event.event_mode}
            </span>
          </p>
        </div>

        {/* Deadline */}
        <div className="flex items-center gap-2">
          <Calendar size={13} style={{ color: 'var(--text-tertiary)' }} />
          <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
            {formatDate(event.registration_deadline)}
          </span>
          {!hasPassed && !isUrgent && (
            <span className="text-xs" style={{ color: 'var(--text-tertiary)' }}>
              — {daysLeft}d remaining
            </span>
          )}
        </div>

        {/* Progress bar — days remaining indicator */}
        {!hasPassed && (
          <div
            className="w-full rounded-full overflow-hidden"
            style={{ height: '3px', background: 'var(--surface-3)' }}
          >
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${Math.max(4, Math.min(100, ((30 - daysLeft) / 30) * 100))}%`,
                background: isUrgent ? '#ef4444' : '#4f46e5',
              }}
            />
          </div>
        )}

        {/* Custom milestones */}
        {event.custom_dates && event.custom_dates.length > 0 && (
          <div className="space-y-1 pt-1">
            {event.custom_dates.slice(0, 2).map(d => (
              <div key={d.id} className="flex items-center justify-between text-xs">
                <span style={{ color: 'var(--text-tertiary)' }}>{d.label}</span>
                <span style={{ color: 'var(--text-secondary)' }}>{formatDate(d.date)}</span>
              </div>
            ))}
          </div>
        )}

        {/* Prize */}
        {event.prize_details && event.prize_details !== 'See Website' && (
          <div className="flex items-center gap-1.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
            <Trophy size={12} />
            <span>{event.prize_details}</span>
          </div>
        )}

        {/* Notes */}
        {event.my_notes && (
          <p
            className="text-xs italic line-clamp-2 leading-relaxed"
            style={{ color: 'var(--text-tertiary)' }}
          >
            {event.my_notes}
          </p>
        )}
      </div>

      {/* Card Footer */}
      <div
        className="px-4 py-3 flex flex-wrap items-center justify-between gap-2"
        style={{ borderTop: '1px solid var(--border)' }}
      >
        <div className="flex items-center gap-2 text-xs">
          {event.fee === 0 ? (
            <span className="text-emerald-600 dark:text-emerald-400 font-medium">Free</span>
          ) : (
            <span style={{ color: 'var(--text-secondary)' }}>
              {event.currency === 'INR' ? '₹' : '$'}{event.fee}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {statusSelect}
          {actions}
        </div>
      </div>
    </div>
  );
}