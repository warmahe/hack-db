'use client';

import React, { useState, useMemo } from 'react';
import { ChevronLeft, ChevronRight, Calendar } from 'lucide-react';
import { HackathonEvent } from '../types';
import { format } from 'date-fns';

interface CalendarGridProps {
  events: HackathonEvent[];
  onEditEvent: (event: HackathonEvent) => void;
}

export const CalendarGrid: React.FC<CalendarGridProps> = ({ events, onEditEvent }) => {
  const [currentMonth, setCurrentMonth] = useState(new Date());

  const year = currentMonth.getFullYear();
  const month = currentMonth.getMonth();

  // Navigation handlers
  const handlePrevMonth = () => {
    setCurrentMonth(new Date(year, month - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentMonth(new Date(year, month + 1, 1));
  };

  const handleToday = () => {
    setCurrentMonth(new Date());
  };

  // Generate days grid
  const gridCells = useMemo(() => {
    const firstDay = new Date(year, month, 1);
    const startDayOfWeek = firstDay.getDay(); // 0 = Sunday, 6 = Saturday
    const totalDays = new Date(year, month + 1, 0).getDate();
    const prevMonthTotalDays = new Date(year, month, 0).getDate();

    const cells: Array<{
      date: Date;
      isCurrentMonth: boolean;
      dateString: string;
    }> = [];

    // Fills from previous month
    for (let i = startDayOfWeek - 1; i >= 0; i--) {
      const d = prevMonthTotalDays - i;
      const prevDate = new Date(year, month - 1, d);
      cells.push({
        date: prevDate,
        isCurrentMonth: false,
        dateString: format(prevDate, 'yyyy-MM-dd')
      });
    }

    // Days of current month
    for (let d = 1; d <= totalDays; d++) {
      const currDate = new Date(year, month, d);
      cells.push({
        date: currDate,
        isCurrentMonth: true,
        dateString: format(currDate, 'yyyy-MM-dd')
      });
    }

    // Fills from next month to complete 6-row grid (42 cells)
    const remaining = 42 - cells.length;
    for (let d = 1; d <= remaining; d++) {
      const nextDate = new Date(year, month + 1, d);
      cells.push({
        date: nextDate,
        isCurrentMonth: false,
        dateString: format(nextDate, 'yyyy-MM-dd')
      });
    }

    return cells;
  }, [year, month]);

  // Map events to dates for fast lookups
  const dateEventsMap = useMemo(() => {
    const map: Record<
      string,
      Array<{
        type: 'deadline' | 'milestone';
        label: string;
        event: HackathonEvent;
      }>
    > = {};

    events.forEach(e => {
      // 1. Deadline
      const dlStr = e.registration_deadline.split('T')[0];
      if (!map[dlStr]) map[dlStr] = [];
      map[dlStr].push({
        type: 'deadline',
        label: 'Deadline',
        event: e
      });

      // 2. Custom milestones
      if (e.custom_dates) {
        e.custom_dates.forEach(m => {
          const milStr = m.date.split('T')[0];
          if (!map[milStr]) map[milStr] = [];
          map[milStr].push({
            type: 'milestone',
            label: m.label,
            event: e
          });
        });
      }
    });

    return map;
  }, [events]);

  const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  return (
    <div className="card p-4 space-y-4" style={{ background: 'var(--surface-0)' }}>
      {/* Calendar Header */}
      <div className="flex items-center justify-between border-b pb-3" style={{ borderColor: 'var(--border)' }}>
        <div className="flex items-center gap-2">
          <Calendar size={15} style={{ color: 'var(--color-accent)' }} />
          <h2 className="text-sm font-semibold tracking-tight text-primary">
            {format(currentMonth, 'MMMM yyyy')}
          </h2>
        </div>
        <div className="flex items-center gap-1.5">
          <button onClick={handleToday} className="btn-secondary px-2.5 py-1 text-xs">
            Today
          </button>
          <button onClick={handlePrevMonth} className="btn-icon" style={{ width: '28px', height: '28px' }}>
            <ChevronLeft size={14} />
          </button>
          <button onClick={handleNextMonth} className="btn-icon" style={{ width: '28px', height: '28px' }}>
            <ChevronRight size={14} />
          </button>
        </div>
      </div>

      {/* Weekdays Row */}
      <div className="grid grid-cols-7 text-center text-[10px] font-semibold tracking-wider text-secondary uppercase">
        {weekdays.map(day => (
          <div key={day} className="py-1">
            {day}
          </div>
        ))}
      </div>

      {/* Calendar Days Grid */}
      <div className="grid grid-cols-7 border-t border-l" style={{ borderColor: 'var(--border)' }}>
        {gridCells.map((cell, index) => {
          const isToday = format(new Date(), 'yyyy-MM-dd') === cell.dateString;
          const cellEvents = dateEventsMap[cell.dateString] || [];
          
          return (
            <div
              key={index}
              className="min-h-[90px] p-1.5 border-r border-b flex flex-col justify-between transition-colors duration-100"
              style={{
                borderColor: 'var(--border)',
                background: !cell.isCurrentMonth
                  ? 'var(--surface-1)'
                  : isToday
                  ? 'var(--surface-2)'
                  : 'var(--surface-0)'
              }}
            >
              {/* Day Number */}
              <span
                className={`text-[10px] font-mono leading-none inline-flex items-center justify-center rounded-full w-5 h-5 ${
                  isToday ? 'bg-indigo-600 text-white font-bold' : ''
                }`}
                style={{
                  color: isToday
                    ? '#ffffff'
                    : cell.isCurrentMonth
                    ? 'var(--text-primary)'
                    : 'var(--text-tertiary)'
                }}
              >
                {cell.date.getDate()}
              </span>

              {/* Day events badges list */}
              <div className="space-y-1 mt-1 flex-1 overflow-y-auto max-h-[70px] scrollbar-none pointer-events-auto">
                {cellEvents.map((ce, cIdx) => {
                  const isDeadline = ce.type === 'deadline';
                  return (
                    <button
                      key={cIdx}
                      onClick={() => onEditEvent(ce.event)}
                      className="w-full text-left truncate block rounded px-1 py-0.5 text-[9px] font-medium border transition-colors leading-tight"
                      style={{
                        background: isDeadline ? 'rgba(124, 58, 237, 0.06)' : 'rgba(16, 185, 129, 0.06)',
                        borderColor: isDeadline ? 'rgba(124, 58, 237, 0.15)' : 'rgba(16, 185, 129, 0.15)',
                        color: isDeadline ? '#7c3aed' : '#059669'
                      }}
                      title={`${ce.event.event_name}: ${ce.label}`}
                    >
                      <span className="font-semibold mr-0.5">
                        {isDeadline ? 'DL' : ce.label}:
                      </span>
                      {ce.event.event_name}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
