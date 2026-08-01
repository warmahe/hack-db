// components/EventCard.tsx
'use client';

import React from 'react';
import { HackathonEvent } from '../types';
import { ExternalLink, Pencil, Trash2, Star, Calendar, MapPin, Globe, Bell, BellOff } from 'lucide-react';
import { differenceInDays, isPast, parseISO, format } from 'date-fns';

interface EventCardProps {
  event: HackathonEvent;
  onEdit: (event: HackathonEvent) => void;
  onDelete: (id: string) => void;
  onStatusChange: (id: string, status: HackathonEvent['status']) => void;
  onToggleMute?: (id: string) => void;
  layout: 'grid' | 'list';
}

const STATUS_CONFIG: Record<HackathonEvent['status'], {
  label: string;
  color: string;     // Text/Border color
  bgLight: string;   // BG color in light mode
  bgDark: string;    // BG color in dark mode
}> = {
  'Needs Research': { label: 'Research', color: '#71717a', bgLight: '#f4f4f5', bgDark: 'rgba(113, 113, 122, 0.15)' },
  'To Apply':       { label: 'To Apply',  color: '#09090b', bgLight: '#e4e4e7', bgDark: 'rgba(255, 255, 255, 0.15)' },
  'Applied':        { label: 'Applied',   color: '#52525b', bgLight: '#f4f4f5', bgDark: 'rgba(244, 244, 245, 0.15)' },
  'Idea Submitted': { label: 'Submitted', color: '#18181b', bgLight: '#e4e4e7', bgDark: 'rgba(228, 228, 231, 0.15)' },
  'Selected':       { label: 'Selected',  color: '#09090b', bgLight: '#d4d4d8', bgDark: 'rgba(255, 255, 255, 0.25)' },
  'Rejected':       { label: 'Rejected',  color: '#a1a1aa', bgLight: '#f4f4f5', bgDark: 'rgba(161, 161, 170, 0.15)' },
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
  const daysLeft = Math.max(0, differenceInDays(deadlineDate, new Date()));
  const hasPassed = isPast(deadlineDate) && !event.registration_deadline.startsWith(new Date().toISOString().split('T')[0]);
  const isDimmed = hasPassed && !['Applied', 'Idea Submitted', 'Selected'].includes(event.status);

  const progressPercent = Math.max(5, Math.min(100, ((30 - daysLeft) / 30) * 100));
  const sc = STATUS_CONFIG[event.status];

  const statusBadge = (
    <span
      className="badge font-medium border"
      style={{
        color: sc.color,
        borderColor: 'var(--border)',
        backgroundColor: 'var(--surface-2)',
      }}
    >
      <span className="w-1.5 h-1.5 rounded-full mr-1.5 shrink-0" style={{ background: sc.color }} />
      {sc.label}
    </span>
  );

  const actions = (
    <div className="flex items-center gap-0.5">
      {event.event_url && (
        <a
          href={event.event_url}
          target="_blank"
          rel="noopener noreferrer"
          className="btn-icon w-7 h-7"
          title="Open website"
        >
          <ExternalLink size={14} />
        </a>
      )}
      <button
        onClick={() => onEdit(event)}
        className="btn-icon w-7 h-7"
        title="Edit"
      >
        <Pencil size={14} />
      </button>
      {onToggleMute && event.id && (
        <button
          onClick={() => onToggleMute(event.id!)}
          className="btn-icon w-7 h-7"
          title={event.mute_notifications ? "Unmute Notifications" : "Stop Notifications"}
        >
          {event.mute_notifications ? <BellOff size={14} className="text-red-500" /> : <Bell size={14} />}
        </button>
      )}
      <button
        onClick={() => onDelete(event.id!)}
        className="btn-icon w-7 h-7"
        title="Delete"
        style={{ color: '#ef4444' }}
      >
        <Trash2 size={14} />
      </button>
    </div>
  );

  const statusSelect = (
    <select
      value={event.status}
      onChange={(e) => onStatusChange(event.id!, e.target.value as HackathonEvent['status'])}
      className="select py-1 text-xs shrink-0"
      style={{ fontSize: '11px', padding: '3px 20px 3px 6px' }}
    >
      <option value="Needs Research">Research</option>
      <option value="To Apply">To Apply</option>
      <option value="Applied">Applied</option>
      <option value="Idea Submitted">Submitted</option>
      <option value="Selected">Selected</option>
      <option value="Rejected">Rejected</option>
    </select>
  );

  // ── LIST LAYOUT ──────────────────────────────────────
  if (layout === 'list') {
    return (
      <div
        className={`group relative card flex flex-col sm:flex-row items-start sm:items-center gap-3 px-4 py-3 transition-all duration-200 border-l-[3px] ${isDimmed ? 'opacity-50' : ''}`}
        style={{
          borderLeftColor: sc.color,
          animation: 'fade-in 120ms ease-out',
        }}
      >
        {/* Pin indicator */}
        {event.is_pinned && (
          <Star size={13} className="shrink-0 text-amber-500 fill-amber-500" />
        )}

        {/* Main info */}
        <div className="flex-1 min-w-0 pr-4">
          <div className="flex items-center gap-2 flex-wrap mb-1">
            <span className="text-[15px] font-bold truncate" style={{ color: 'var(--text-primary)' }}>
              {event.event_name}
            </span>
            {statusBadge}
          </div>
          <div className="flex items-center gap-3 flex-wrap text-[13px]" style={{ color: 'var(--text-secondary)' }}>
            <span className="font-medium">{event.organizer}</span>
            <span style={{ color: 'var(--border-strong)' }}>·</span>
            <span className="flex items-center gap-1">
              {event.event_mode === 'Online' ? <Globe size={11} /> : <MapPin size={11} />}
              {event.event_mode}
            </span>
            <span style={{ color: 'var(--border-strong)' }}>·</span>
            <span className="flex items-center gap-1">
              <Calendar size={11} />
              {formatDate(event.registration_deadline)}
            </span>
          </div>
        </div>

        {/* Floating Right Pill Badges */}
        <div className="flex items-center gap-1.5 shrink-0 self-start sm:self-center">
          {event.prize_details && event.prize_details !== 'See Website' && (
            <span className="px-2 py-0.5 text-[10px] font-mono font-bold tracking-wide rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 border border-zinc-200 dark:border-zinc-700/50">
              {event.prize_details}
            </span>
          )}
          <span className="px-2 py-0.5 text-[10px] font-mono font-bold tracking-wide rounded bg-zinc-950 dark:bg-zinc-50 text-zinc-50 dark:text-zinc-950 border border-zinc-800 dark:border-zinc-200">
            {daysLeft === 0 ? 'TODAY' : `${daysLeft}D LEFT`}
          </span>
        </div>

        {/* Action controls (hover reveal) */}
        <div className="flex items-center gap-2 shrink-0 border-t sm:border-0 pt-2 sm:pt-0 mt-2 sm:mt-0 w-full sm:w-auto opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity duration-200" style={{ borderColor: 'var(--border)' }}>
          {statusSelect}
          {actions}
        </div>

        {/* Absolute bottom edge progress bar */}
        {!hasPassed && (
          <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-zinc-100 dark:bg-zinc-800/40 overflow-hidden">
            <div
              className="h-full transition-all duration-300"
              style={{
                width: `${progressPercent}%`,
                background: 'var(--color-accent)'
              }}
            />
          </div>
        )}
      </div>
    );
  }

  // ── GRID LAYOUT (FLOATING TILE) ──────────────────────────────
  return (
    <div
      className={`group relative card flex flex-col justify-between overflow-hidden transition-all duration-200 bg-surface-0 border border-zinc-200 dark:border-zinc-800/80 hover:-translate-y-0.5 hover:shadow-sm min-h-[160px] ${isDimmed ? 'opacity-50' : ''}`}
      style={{
        animation: 'fade-in 120ms ease-out',
      }}
    >
      {/* High-Visibility Top-Right badges */}
      <div className="absolute top-3 right-3 flex items-center gap-1.5 z-10">
        {event.prize_details && event.prize_details !== 'See Website' && (
          <span className="px-2 py-0.5 text-[10px] font-mono font-bold tracking-wide rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 border border-zinc-200 dark:border-zinc-700/50">
            {event.prize_details}
          </span>
        )}
        <span className="px-2 py-0.5 text-[10px] font-mono font-bold tracking-wide rounded bg-zinc-950 dark:bg-zinc-50 text-zinc-50 dark:text-zinc-950 border border-zinc-850 dark:border-zinc-250">
          {daysLeft === 0 ? 'TODAY' : `${daysLeft}D LEFT`}
        </span>
      </div>

      {/* Main Container */}
      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
        <div className="space-y-1.5 pr-28">
          {/* Status Badge & Pin */}
          <div className="flex items-center gap-1.5">
            {statusBadge}
            {event.is_pinned && (
              <Star size={13} className="text-amber-500 fill-amber-500 shrink-0" />
            )}
          </div>

          {/* Title */}
          <div>
            <h3 className="text-[15px] font-bold leading-snug line-clamp-1" style={{ color: 'var(--text-primary)' }}>
              {event.event_name}
            </h3>
            <p className="text-[12px] mt-0.5 flex items-center gap-1.5" style={{ color: 'var(--text-secondary)' }}>
              <span className="truncate max-w-[120px] font-medium">{event.organizer}</span>
              <span style={{ color: 'var(--border-strong)' }}>·</span>
              <span className="flex items-center gap-0.5">
                {event.event_mode === 'Online' ? <Globe size={10} /> : <MapPin size={10} />}
                {event.event_mode}
              </span>
            </p>
          </div>

          {/* Date */}
          <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--text-secondary)' }}>
            <Calendar size={12} style={{ color: 'var(--text-tertiary)' }} />
            <span>{formatDate(event.registration_deadline)}</span>
          </div>

          {/* Hover Reveal Notes */}
          {event.my_notes && (
            <p
              className="text-xs leading-relaxed italic border-t pt-1.5 transition-all duration-300 max-h-0 opacity-0 group-hover:max-h-16 group-hover:opacity-100 overflow-hidden"
              style={{ color: 'var(--text-tertiary)', borderColor: 'var(--border)' }}
            >
              {event.my_notes}
            </p>
          )}
        </div>
      </div>

      {/* Footer / Controls (Reveals on Hover) */}
      <div
        className="px-4 py-2.5 flex items-center justify-between gap-2 border-t bg-surface-1 transition-opacity duration-200 opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
        style={{ borderTop: '1px solid var(--border)' }}
      >
        <div className="text-xs font-semibold">
          {event.fee === 0 ? (
            <span className="text-emerald-600 dark:text-emerald-400">Free</span>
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

      {/* Absolute bottom edge progress bar */}
      {!hasPassed && (
        <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-zinc-100 dark:bg-zinc-800/40 overflow-hidden">
          <div
            className="h-full transition-all duration-300"
            style={{
              width: `${progressPercent}%`,
              background: 'var(--color-accent)'
            }}
          />
        </div>
      )}
    </div>
  );
}