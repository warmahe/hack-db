// components/EventCard.tsx
'use client';

import React from 'react';
import { HackathonEvent } from '../types';
import { ArrowUpRight, Award, Coins, Settings, Trash2, Bell, Star } from 'lucide-react';
import { differenceInDays, isPast, parseISO, format } from 'date-fns';

interface EventCardProps {
  event: HackathonEvent;
  onEdit: (event: HackathonEvent) => void;
  onDelete: (id: string) => void;
  onStatusChange: (id: string, status: HackathonEvent['status']) => void;
  layout: 'grid' | 'list';
}

export default function EventCard({ event, onEdit, onDelete, onStatusChange, layout }: EventCardProps) {
  const deadlineDate = parseISO(event.registration_deadline);
  const daysRemaining = differenceInDays(deadlineDate, new Date());
  const passed = isPast(deadlineDate) && !event.registration_deadline.startsWith(new Date().toISOString().split('T')[0]);
  
  const isIgnoredOrPassed = passed && !['Applied', 'Idea Submitted', 'Selected'].includes(event.status);
  const isUrgent = !passed && daysRemaining <= 3 && daysRemaining >= 0;

  const formatFriendlyDate = (dateString: string) => {
    try {
      return format(parseISO(dateString), 'MMM d, yyyy');
    } catch {
      return dateString;
    }
  };

  const statusColors: Record<HackathonEvent['status'], { badge: string; border: string }> = {
    'Needs Research': { 
      badge: 'bg-stone-100 text-stone-700 border-stone-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700',
      border: 'border-l-slate-400 dark:border-l-zinc-650'
    },
    'To Apply': { 
      badge: 'bg-sky-100 text-sky-700 border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-900/30',
      border: 'border-l-sky-500 dark:border-l-sky-600'
    },
    'Applied': { 
      badge: 'bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900/30',
      border: 'border-l-amber-500 dark:border-l-amber-600'
    },
    'Idea Submitted': { 
      badge: 'bg-purple-100 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-900/30',
      border: 'border-l-purple-500 dark:border-l-purple-600'
    },
    'Selected': { 
      badge: 'bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900/30',
      border: 'border-l-emerald-500 dark:border-l-emerald-600'
    },
    'Rejected': { 
      badge: 'bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-900/30 line-through',
      border: 'border-l-rose-400 dark:border-l-rose-600'
    },
  };

  const currentTheme = statusColors[event.status];

  // ==========================================
  // RENDER OPTION 1: HORIZONTAL LIST ROW
  // ==========================================
  if (layout === 'list') {
    return (
      <div 
        className={`relative w-full py-4.5 px-6 border bg-white dark:bg-[#0D0D0F] rounded-3xl flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 transition-all duration-200 ${
          isIgnoredOrPassed 
            ? 'opacity-40 saturate-50 dark:bg-[#060607] border-stone-200 dark:border-zinc-900' 
            : event.is_pinned 
              ? 'border-l-4 border-l-[#B55A47] border-stone-200 dark:border-zinc-805' 
              : 'border-stone-200 dark:border-zinc-800/80 hover:border-stone-300 dark:hover:border-zinc-800 hover:bg-stone-50/20 dark:hover:bg-zinc-900/10'
        }`}
      >
        {/* Core Info Column */}
        <div className="flex-1 min-w-0 space-y-1.5">
          <div className="flex items-center gap-3">
            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${currentTheme.badge}`}>
              {event.status}
            </span>
            {event.is_pinned && (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wide">
                <Star className="w-3.5 h-3.5 fill-current" /> High Priority
              </span>
            )}
            {isUrgent && (
              <span className="text-[10px] font-bold text-rose-600 dark:text-rose-400 tracking-tight uppercase">
                Attention: Closes in {daysRemaining} days
              </span>
            )}
          </div>

          <h3 className="text-base font-bold text-stone-900 dark:text-white tracking-tight leading-tight">
            {event.event_name}
          </h3>
          <p className="text-xs text-stone-500 dark:text-zinc-400 font-medium">
            Hosted by {event.organizer} • {event.event_mode} formatting
          </p>
        </div>

        {/* Milestone Dates Column */}
        <div className="flex flex-col sm:flex-row gap-x-8 gap-y-2 py-1 text-xs text-stone-600 dark:text-zinc-300 font-medium lg:border-l lg:border-stone-200 lg:dark:border-zinc-800 lg:pl-8">
          <div>
            <span className="text-stone-400 dark:text-zinc-500 block text-[9px] tracking-wider uppercase font-semibold">Registration deadline</span>
            <span className="text-stone-800 dark:text-zinc-200 font-bold">{formatFriendlyDate(event.registration_deadline)}</span>
          </div>
          {event.custom_dates && event.custom_dates.map(d => (
            <div key={d.id}>
              <span className="text-stone-400 dark:text-zinc-500 block text-[9px] tracking-wider uppercase font-semibold">{d.label}</span>
              <span className="text-stone-800 dark:text-zinc-200 font-bold">{formatFriendlyDate(d.date)}</span>
            </div>
          ))}
        </div>

        {/* Currency & Financial Details */}
        <div className="text-xs text-stone-600 dark:text-zinc-300 lg:border-l lg:border-stone-200 lg:dark:border-zinc-800 lg:pl-8 min-w-[100px]">
          <span className="text-stone-400 dark:text-zinc-500 block text-[9px] tracking-wider uppercase font-semibold">Fee / Price</span>
          <span className="font-bold text-stone-800 dark:text-zinc-200">
            {event.fee === 0 ? <span className="text-emerald-600 dark:text-emerald-400">Free</span> : `${event.currency === 'INR' ? '₹' : '$'}${event.fee}`}
          </span>
        </div>

        {/* Action Panel Column */}
        <div className="flex items-center gap-3 min-w-[150px] justify-end lg:border-l lg:border-stone-200 lg:dark:border-zinc-800 lg:pl-8 pt-2 lg:pt-0">
          <select
            value={event.status}
            onChange={(e) => onStatusChange(event.id!, e.target.value as any)}
            className="text-xs bg-stone-50 dark:bg-zinc-900 text-stone-700 dark:text-zinc-300 border border-stone-200 dark:border-zinc-800 rounded-xl py-1 px-2.5 outline-none cursor-pointer"
          >
            <option value="Needs Research">Needs Research</option>
            <option value="To Apply">To Apply</option>
            <option value="Applied">Applied</option>
            <option value="Idea Submitted">Idea Submitted</option>
            <option value="Selected">Selected</option>
            <option value="Rejected">Rejected</option>
          </select>

          <div className="flex items-center gap-1">
            {event.event_url && (
              <a href={event.event_url} target="_blank" rel="noopener noreferrer" className="p-1.5 text-stone-400 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-white" title="Visit webpage">
                <ArrowUpRight className="w-4 h-4" />
              </a>
            )}
            <button onClick={() => onEdit(event)} className="p-1.5 text-stone-400 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-white" title="Configure details"><Settings className="w-4 h-4" /></button>
            <button onClick={() => onDelete(event.id!)} className="p-1.5 text-stone-400 dark:text-zinc-400 hover:text-rose-600" title="Delete entry"><Trash2 className="w-4 h-4" /></button>
          </div>
        </div>
      </div>
    );
  }

  // ==========================================
  // RENDER OPTION 2: THE "SOFT BENTO" GRID
  // ==========================================
  return (
    <div 
      className={`relative border bg-white dark:bg-[#0D0D0F] rounded-3xl p-6 flex flex-col justify-between gap-6 transition-all duration-300 shadow-[0_15px_45px_rgba(28,25,23,0.012)] border-l-4 ${currentTheme.border} ${
        isIgnoredOrPassed 
          ? 'opacity-40 saturate-50 dark:bg-[#060607] border-stone-200 dark:border-zinc-900' 
          : event.is_pinned 
            ? 'shadow-[0_15px_30px_rgba(181,90,71,0.03)]' 
            : 'border-stone-200 dark:border-zinc-800/80 hover:border-stone-300 dark:hover:border-zinc-800 hover:shadow-[0_20px_50px_rgba(28,25,23,0.045)] dark:hover:bg-[#121215]'
      }`}
    >
      <div>
        {/* Status Indicators */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${currentTheme.badge}`}>
              {event.status}
            </span>
            {event.is_pinned && (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wide">
                <Star className="w-3.5 h-3.5 fill-current" /> High Priority
              </span>
            )}
          </div>
          {isUrgent && (
            <span className="text-[10px] font-bold text-rose-600 dark:text-rose-400 tracking-tight uppercase">
              Closes in {daysRemaining} days
            </span>
          )}
          {passed && !isUrgent && (
            <span className="text-[10px] font-bold text-stone-400 dark:text-zinc-500 uppercase tracking-wider">
              Registration closed
            </span>
          )}
        </div>

        {/* Title */}
        <div className="mt-4">
          <h3 className="font-bold text-stone-900 dark:text-white tracking-tight text-lg leading-tight">
            {event.event_name}
          </h3>
          <p className="text-xs text-stone-500 dark:text-zinc-400 font-medium mt-1">
            Hosted by {event.organizer} • {event.event_mode} format
          </p>
        </div>

        {/* Milestones Panel */}
        <div className="mt-5 p-4.5 bg-[#F8FAFC] dark:bg-black rounded-2xl border border-stone-200 dark:border-zinc-800 space-y-3.5">
          <div className="flex justify-between items-center text-[10px] font-bold text-stone-400 dark:text-zinc-500 uppercase tracking-wider border-b border-stone-200 dark:border-zinc-800 pb-2">
            <span>Key Dates & Deadlines</span>
            <span>Date</span>
          </div>
          
          <div className="flex justify-between items-center text-xs text-stone-850 dark:text-zinc-200">
            <span className="font-semibold text-stone-500 dark:text-zinc-400">Registration Closes</span>
            <span className="font-bold">{formatFriendlyDate(event.registration_deadline)}</span>
          </div>

          {event.custom_dates && event.custom_dates.map(d => (
            <div key={d.id} className="flex justify-between items-center text-xs text-stone-850 dark:text-zinc-200">
              <span className="font-semibold text-stone-500 dark:text-zinc-400">{d.label}</span>
              <span className="font-bold">{formatFriendlyDate(d.date)}</span>
            </div>
          ))}
        </div>

        {/* Alert Registration Indicator */}
        {event.notify_before_days !== undefined && event.notify_before_days !== null && (
          <div className="mt-3 flex items-center gap-1.5 px-3.5 py-2 bg-[#F8FAFC] dark:bg-black border border-stone-200 dark:border-zinc-800 rounded-xl text-[10px] text-stone-500 dark:text-zinc-400 font-medium">
            <Bell className="w-3.5 h-3.5 text-rose-500 dark:text-[#E07D6D]" />
            <span>Alert scheduled {event.notify_before_days === 0 ? 'on deadline day' : `${event.notify_before_days} day before`}</span>
          </div>
        )}

        {/* Notes */}
        {event.my_notes && (
          <p className="mt-4 text-xs text-stone-500 dark:text-zinc-400 italic bg-stone-50/50 dark:bg-zinc-900/40 p-3 rounded-xl border border-stone-100 dark:border-zinc-800/60">
            &ldquo;{event.my_notes}&rdquo;
          </p>
        )}
      </div>

      {/* Action Row */}
      <div className="pt-4 border-t border-stone-100 dark:border-zinc-800 flex items-center justify-between gap-4">
        <select
          value={event.status}
          onChange={(e) => onStatusChange(event.id!, e.target.value as any)}
          className="text-xs bg-stone-50 dark:bg-zinc-900 text-stone-700 dark:text-zinc-300 border border-stone-200 dark:border-zinc-800 rounded-xl py-2 px-3 outline-none cursor-pointer hover:border-stone-300 transition-all"
        >
          <option value="Needs Research">Needs Research</option>
          <option value="To Apply">To Apply</option>
          <option value="Applied">Applied</option>
          <option value="Idea Submitted">Idea Submitted</option>
          <option value="Selected">Selected</option>
          <option value="Rejected">Rejected</option>
        </select>

        <div className="flex items-center gap-1">
          {event.currency && (
            <div className="mr-2 text-xs text-stone-500 dark:text-zinc-400 font-semibold bg-stone-50 dark:bg-black border border-stone-200 dark:border-zinc-800 py-1 px-2.5 rounded-lg">
              Fee: {event.fee === 0 ? <span className="text-emerald-650 dark:text-[#86EFAF] font-bold">Free</span> : `${event.currency === 'INR' ? '₹' : '$'}${event.fee}`}
            </div>
          )}

          {event.event_url && (
            <a 
              href={event.event_url} 
              target="_blank" 
              rel="noopener noreferrer" 
              className="p-2 text-stone-400 dark:text-zinc-400 hover:text-stone-900 hover:bg-stone-50 rounded-xl transition-colors flex items-center gap-1 text-xs font-semibold"
            >
              <span>Visit</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </a>
          )}
          <button 
            onClick={() => onEdit(event)} 
            className="p-2 text-stone-400 hover:text-stone-900 hover:bg-stone-50 rounded-xl transition-all"
            title="Configure Details"
          >
            <Settings className="w-4 h-4" />
          </button>
          <button 
            onClick={() => onDelete(event.id!)} 
            className="p-2 text-stone-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-all"
            title="Delete Entry"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}