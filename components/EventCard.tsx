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

const STATUS_CONFIG: Record<HackathonEvent['status'], {
  label: string;
  color: string;     // Text/Border color
  bgLight: string;   // BG color in light mode
  bgDark: string;    // BG color in dark mode
}> = {
  'Needs Research': { label: 'Research', color: '#d97706', bgLight: '#fef3c7', bgDark: 'rgba(217, 119, 6, 0.15)' },
  'To Apply':       { label: 'To Apply',  color: '#2563eb', bgLight: '#eff6ff', bgDark: 'rgba(37, 99, 235, 0.15)' },
  'Applied':        { label: 'Applied',   color: '#7c3aed', bgLight: '#f5f3ff', bgDark: 'rgba(124, 58, 237, 0.15)' },
  'Idea Submitted': { label: 'Submitted', color: '#db2777', bgLight: '#fdf2f8', bgDark: 'rgba(219, 39, 119, 0.15)' },
  'Selected':       { label: 'Selected',  color: '#059669', bgLight: '#ecfdf5', bgDark: 'rgba(5, 150, 105, 0.15)' },
  'Rejected':       { label: 'Rejected',  color: '#dc2626', bgLight: '#fef2f2', bgDark: 'rgba(220, 38, 38, 0.15)' },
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

  const sortedMilestones = React.useMemo(() => {
    if (!event.custom_dates || event.custom_dates.length === 0) return [];
    return [...event.custom_dates].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  }, [event.custom_dates]);

  const milestoneTrack = sortedMilestones.length > 0 && (
    <div className="pt-2 mt-2 border-t" style={{ borderColor: 'var(--border)' }}>
      <div className="flex items-center justify-between text-[8px] font-mono mb-1 font-semibold" style={{ color: 'var(--text-secondary)' }}>
        <span>Milestone Progress</span>
        <span style={{ color: 'var(--color-accent)' }}>
          {sortedMilestones.filter(m => isPast(parseISO(m.date))).length}/{sortedMilestones.length} Passed
        </span>
      </div>
      <div className="relative flex items-center justify-between h-4 mt-1 px-1">
        {/* Track Line */}
        <div className="absolute left-1 right-1 h-0.5 bg-zinc-200 dark:bg-zinc-800 z-0" />
        
        {sortedMilestones.map((m, idx) => {
          const mDate = parseISO(m.date);
          const isDone = isPast(mDate);
          return (
            <div
              key={m.id || idx}
              className="relative z-10 flex flex-col items-center group cursor-help"
            >
              <div
                className="w-1.5 h-1.5 rounded-full border transition-all"
                style={{
                  background: isDone ? '#059669' : 'var(--surface-0)',
                  borderColor: isDone ? '#059669' : 'var(--border-strong)',
                  borderWidth: '1.5px'
                }}
              />
              {/* Tooltip on Hover */}
              <div className="absolute bottom-3.5 hidden group-hover:flex flex-col items-center bg-zinc-950 text-white text-[8px] px-1.5 py-0.5 rounded shadow z-30 whitespace-nowrap pointer-events-none border border-border">
                <span className="font-semibold">{m.label}</span>
                <span className="opacity-80 font-mono text-[7px]">{formatDate(m.date)}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  const statusBadge = (
    <span
      className="badge font-medium border"
      style={{
        color: sc.color,
        borderColor: sc.color + '25',
        backgroundColor: sc.color + '12',
      }}
    >
      <span className="w-1.5 h-1.5 rounded-full mr-1.5 shrink-0" style={{ background: sc.color }} />
      {sc.label}
    </span>
  );

  const urgencyBadge = isUrgent ? (
    <span className="badge" style={{ color: '#dc2626', background: 'rgba(220, 38, 38, 0.08)', borderColor: 'rgba(220, 38, 38, 0.2)' }}>
      <Clock size={11} className="mr-1" />
      {daysLeft === 0 ? 'Today' : `${daysLeft}d left`}
    </span>
  ) : hasPassed ? (
    <span className="badge" style={{ color: 'var(--text-tertiary)', background: 'var(--surface-2)', borderColor: 'var(--border)' }}>
      Ended
    </span>
  ) : null;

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
          {event.mute_notifications ? <BellOff size={14} style={{ color: '#ef4444' }} /> : <Bell size={14} />}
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
        className={`card flex flex-col sm:flex-row items-start sm:items-center gap-3 px-4 py-2.5 transition-all duration-150 ${isDimmed ? 'opacity-50' : ''}`}
        style={{
          borderLeft: `3px solid ${sc.color}`,
          animation: 'fade-in 120ms ease-out',
          boxShadow: event.is_pinned
            ? '0 0 0 1px rgba(245, 158, 11, 0.15), 0 1px 4px rgba(245, 158, 11, 0.08)'
            : undefined
        }}
      >
        {/* Pin indicator */}
        {event.is_pinned && (
          <Star size={13} className="shrink-0 text-amber-500 fill-amber-500" />
        )}

        {/* Main info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-0.5">
            <span className="text-sm font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
              {event.event_name}
            </span>
            {statusBadge}
            {urgencyBadge}
          </div>
          <div className="flex items-center gap-3 flex-wrap text-xs" style={{ color: 'var(--text-secondary)' }}>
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
            <span style={{ color: 'var(--border-strong)' }}>·</span>
            {event.fee === 0 ? (
              <span className="text-emerald-600 dark:text-emerald-400 font-medium">Free</span>
            ) : (
              <span>
                {event.currency === 'INR' ? '₹' : '$'}{event.fee}
              </span>
            )}
          </div>
          {milestoneTrack}
        </div>

        {/* Controls */}
        <div className="flex items-center justify-between w-full sm:w-auto sm:justify-end gap-2 shrink-0 border-t sm:border-0 pt-2 sm:pt-0 mt-2 sm:mt-0" style={{ borderColor: 'var(--border)' }}>
          {statusSelect}
          {actions}
        </div>
      </div>
    );
  }

  // ── GRID LAYOUT ──────────────────────────────────────
  return (
    <div
      className={`card flex flex-col h-full transition-all duration-150 ${isDimmed ? 'opacity-50' : ''}`}
      style={{
        borderTop: `3px solid ${sc.color}`,
        animation: 'fade-in 120ms ease-out',
        boxShadow: event.is_pinned
          ? '0 0 0 1px rgba(245, 158, 11, 0.15), 0 1px 4px rgba(245, 158, 11, 0.08)'
          : undefined
      }}
    >
      {/* Card Body */}
      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
        <div className="space-y-2">
          {/* Tags row */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 flex-wrap">
              {statusBadge}
              {urgencyBadge}
            </div>
            {event.is_pinned && (
              <Star size={13} className="text-amber-500 fill-amber-500 shrink-0" />
            )}
          </div>

          {/* Title */}
          <div>
            <h3 className="text-sm font-semibold leading-snug line-clamp-1" style={{ color: 'var(--text-primary)' }}>
              {event.event_name}
            </h3>
            <p className="text-[11px] mt-0.5 flex items-center gap-1.5" style={{ color: 'var(--text-secondary)' }}>
              <span className="truncate max-w-[120px] font-medium">{event.organizer}</span>
              <span style={{ color: 'var(--border-strong)' }}>·</span>
              <span className="flex items-center gap-0.5">
                {event.event_mode === 'Online' ? <Globe size={10} /> : <MapPin size={10} />}
                {event.event_mode}
              </span>
            </p>
          </div>

          {/* Deadline info */}
          <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--text-secondary)' }}>
            <Calendar size={12} style={{ color: 'var(--text-tertiary)' }} />
            <span>{formatDate(event.registration_deadline)}</span>
            {!hasPassed && !isUrgent && (
              <span className="text-[10px]" style={{ color: 'var(--text-tertiary)' }}>
                ({daysLeft}d left)
              </span>
            )}
          </div>

          {/* Progress bar or Milestone Track */}
          {sortedMilestones.length > 0 ? (
            milestoneTrack
          ) : (
            !hasPassed && (
              <div className="w-full rounded-full overflow-hidden bg-stone-200 dark:bg-zinc-800" style={{ height: '3px', marginTop: '8px' }}>
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${Math.max(4, Math.min(100, ((30 - daysLeft) / 30) * 100))}%`,
                    background: isUrgent ? '#dc2626' : 'var(--color-accent)',
                  }}
                />
              </div>
            )
          )}

          {/* Prize details */}
          {event.prize_details && event.prize_details !== 'See Website' && (
            <div className="flex items-center gap-1.5 text-xs text-amber-600 dark:text-amber-400 font-medium pt-1">
              <Trophy size={11} className="shrink-0" />
              <span className="truncate">{event.prize_details}</span>
            </div>
          )}

          {/* Notes */}
          {event.my_notes && (
            <p
              className="text-[11px] leading-relaxed italic line-clamp-2 border-t pt-1.5"
              style={{ color: 'var(--text-tertiary)', borderColor: 'var(--border)' }}
            >
              {event.my_notes}
            </p>
          )}
        </div>
      </div>

      {/* Card Footer */}
      <div
        className="px-4 py-2.5 flex items-center justify-between gap-2 border-t"
        style={{ borderTop: '1px solid var(--border)', background: 'var(--surface-0)' }}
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
    </div>
  );
}