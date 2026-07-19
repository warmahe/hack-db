// components/Dashboard.tsx
'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { HackathonEvent } from '../types';
import { supabase } from '../lib/supabaseClient';
import EventCard from './EventCard';
import EventModal from './EventModal';
import { Plus, LayoutGrid, List, Search, Bell, Sun, Moon } from 'lucide-react';
import { differenceInDays, isPast, parseISO } from 'date-fns';

export default function Dashboard() {
  const [events, setEvents] = useState<HackathonEvent[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'board' | 'list'>('board'); // Board maps to 'Grid' view internally, List to 'List'
  const [search, setSearch] = useState('');
  const [modeFilter, setModeFilter] = useState<'All' | 'Online' | 'Offline' | 'Hybrid'>('All');
  const [activeStatus, setActiveStatus] = useState<string>('All');
  
  // Theme state: 'light' or 'dark'
  const [theme, setTheme] = useState<'light' | 'dark'>('light');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<HackathonEvent | null>(null);

  // Sync state theme to root document class list
  useEffect(() => {
    const savedTheme = localStorage.getItem('theme_preference') as 'light' | 'dark';
    if (savedTheme) {
      setTheme(savedTheme);
      applyTheme(savedTheme);
    } else {
      applyTheme('light');
    }
    fetchEvents();
  }, []);

  const applyTheme = (nextTheme: 'light' | 'dark') => {
    const root = window.document.documentElement;
    if (nextTheme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  };

  const toggleTheme = () => {
    const nextTheme = theme === 'light' ? 'dark' : 'light';
    setTheme(nextTheme);
    localStorage.setItem('theme_preference', nextTheme);
    applyTheme(nextTheme);
  };

  const fetchEvents = async () => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase.from('hackathons').select('*');
      if (error) throw error;
      setEvents(data || []);
    } catch (err) {
      console.error('Error fetching dashboard entries:', err);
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
      console.error('Error executing save:', err);
    }
  };

  const handleDeleteEvent = async (id: string) => {
    if (!confirm('Proceed with deleting this entry from your active tracking timeline?')) return;
    try {
      const { error } = await supabase.from('hackathons').delete().eq('id', id);
      if (error) throw error;
      fetchEvents();
    } catch (err) {
      console.error('Error deleting timeline entry:', err);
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

  // Compile real-time deadline warnings (within 3 days from July 19, 2026)
  const urgencyRadarEvents = useMemo(() => {
    return events.filter(e => {
      const dl = parseISO(e.registration_deadline);
      const diff = differenceInDays(dl, new Date());
      const passed = isPast(dl) && !e.registration_deadline.startsWith(new Date().toISOString().split('T')[0]);
      return !passed && diff <= 3 && diff >= 0 && !['Selected', 'Rejected', 'Applied'].includes(e.status);
    });
  }, [events]);

  const processedEvents = useMemo(() => {
    return events
      .filter(e => {
        const matchesSearch = e.event_name.toLowerCase().includes(search.toLowerCase()) || 
                              e.organizer.toLowerCase().includes(search.toLowerCase());
        const matchesMode = modeFilter === 'All' || e.event_mode === modeFilter;
        const matchesStatus = activeStatus === 'All' || e.status === activeStatus;
        return matchesSearch && matchesMode && matchesStatus;
      })
      .sort((a, b) => {
        const dateA = new Date(a.registration_deadline).getTime();
        const dateB = new Date(b.registration_deadline).getTime();
        const isPastA = isPast(parseISO(a.registration_deadline)) && !a.registration_deadline.startsWith(new Date().toISOString().split('T')[0]);
        const isPastB = isPast(parseISO(b.registration_deadline)) && !b.registration_deadline.startsWith(new Date().toISOString().split('T')[0]);

        // 1. Lapsed/Passed events always sink to the bottom of the feed
        if (isPastA && !isPastB) return 1;
        if (!isPastA && isPastB) return -1;

        // 2. If both are active, High Priority (Pinned) events float to the top
        const pinA = a.is_pinned ? 1 : 0;
        const pinB = b.is_pinned ? 1 : 0;
        if (pinA !== pinB) return pinB - pinA;

        // 3. Otherwise, sort strictly by nearest upcoming deadline ascending
        return dateA - dateB;
      });
  }, [events, search, modeFilter, activeStatus]);

  const statusCategories = ['All', 'Needs Research', 'To Apply', 'Applied', 'Idea Submitted', 'Selected', 'Rejected'];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 relative">
      
      {/* Background low-opacity glowing clay/rust accent orbs (Only visible on dark mode) */}
      <div className="hidden dark:block absolute top-10 left-1/4 -z-20 w-96 h-96 bg-[#B55A47]/5 rounded-full blur-3xl" />
      <div className="hidden dark:block absolute bottom-10 right-1/4 -z-20 w-96 h-96 bg-[#B55A47]/5 rounded-full blur-3xl" />

      {/* Controller Bar Header (No DevSprint Navbar Above It) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-stone-200 dark:border-zinc-800/80">
        <div className="space-y-1">
          <span className="text-[10px] font-mono tracking-widest text-stone-400 dark:text-zinc-500 uppercase">Workspace Timeline</span>
          <h2 className="text-xl font-bold tracking-tight text-stone-900 dark:text-white">
            Registry Feed
          </h2>
        </div>
        
        <div className="flex items-center gap-3">
          {/* Theme Toggle Button */}
          <button
            onClick={toggleTheme}
            className="p-2.5 bg-white dark:bg-[#0D0D0F] border border-stone-200 dark:border-zinc-800/80 rounded-xl text-stone-400 hover:text-stone-900 dark:hover:text-white transition-colors cursor-pointer"
            title={theme === 'light' ? 'Enable dark black mode' : 'Enable vibrant light mode'}
          >
            {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </button>

          <button
            onClick={() => { setEditingEvent(null); setIsModalOpen(true); }}
            className="flex items-center justify-center gap-2 px-5 py-2.5 bg-stone-900 hover:bg-stone-850 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-black rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Add Hackathon
          </button>
        </div>
      </div>

      {/* Real-time Urgency Radar Banner */}
      {urgencyRadarEvents.length > 0 && (
        <div className="border border-[#B55A47]/30 bg-[#B55A47]/5 p-5 rounded-3xl shadow-sm">
          <h3 className="text-xs font-mono font-bold text-[#B55A47] dark:text-[#E07D6D] tracking-widest uppercase mb-3 flex items-center gap-2">
            <Bell className="w-4 h-4 animate-bounce" /> Upcoming Deadlines Alert
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {urgencyRadarEvents.map(event => (
              <div 
                key={event.id}
                className="bg-white dark:bg-[#0D0D0F] border border-stone-200 dark:border-zinc-800/80 p-4.5 rounded-2xl flex items-center justify-between gap-4 shadow-sm"
              >
                <div className="min-w-0">
                  <h4 className="text-xs font-bold text-stone-900 dark:text-white truncate">{event.event_name}</h4>
                  <p className="text-[10px] font-mono text-stone-400 dark:text-zinc-500 mt-0.5">Closes: {event.registration_deadline}</p>
                </div>
                {event.event_url && (
                  <a
                    href={event.event_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 bg-[#2C4A3E] hover:bg-[#1E332A] text-white rounded-xl text-[10px] font-mono tracking-wider transition-all"
                  >
                    Apply
                  </a>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Workspace Control Panel */}
      <div className="bg-white dark:bg-[#0D0D0F] border border-stone-200 dark:border-zinc-800/80 p-5 rounded-3xl flex flex-col gap-4 shadow-sm">
        
        {/* Search & Modes */}
        <div className="flex flex-col lg:flex-row gap-4 items-center justify-between w-full">
          <div className="flex flex-col sm:flex-row gap-3 w-full lg:w-auto flex-1 max-w-2xl">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-2.5 w-4 h-4 text-stone-400 animate-pulse" />
              <input
                type="text"
                placeholder="Search event title, organizer host..."
                className="w-full pl-9 pr-4 py-2 bg-stone-50 dark:bg-black border border-stone-200 dark:border-zinc-800/80 rounded-xl text-xs text-stone-900 dark:text-white focus:border-stone-400 outline-none transition-all placeholder:text-stone-400 dark:placeholder:text-zinc-650"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <div className="relative">
              <select
                className="w-full sm:w-48 px-3 py-2 bg-stone-50 dark:bg-black border border-stone-200 dark:border-zinc-800/80 rounded-xl text-xs text-stone-700 dark:text-zinc-300 focus:border-stone-400 outline-none cursor-pointer"
                value={modeFilter}
                onChange={(e) => setModeFilter(e.target.value as any)}
              >
                <option value="All">All Formats</option>
                <option value="Online">Online Format</option>
                <option value="Offline">Offline Format</option>
                <option value="Hybrid">Hybrid Format</option>
              </select>
            </div>
          </div>

          <div className="flex border border-stone-200 dark:border-zinc-800/80 rounded-xl p-0.5 bg-stone-50 dark:bg-black self-end lg:self-auto">
            <button
              onClick={() => setViewMode('board')}
              className={`p-1.5 rounded-lg transition-all flex items-center gap-1 text-[11px] font-mono cursor-pointer ${viewMode === 'board' ? 'bg-white dark:bg-[#0D0D0F] border border-stone-200 dark:border-zinc-800/85 text-stone-900 dark:text-white shadow-xs' : 'text-stone-400 hover:text-stone-700 dark:hover:text-zinc-300'}`}
            >
              <LayoutGrid className="w-3.5 h-3.5" /> GRID
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`p-1.5 rounded-lg transition-all flex items-center gap-1 text-[11px] font-mono cursor-pointer ${viewMode === 'list' ? 'bg-white dark:bg-[#0D0D0F] border border-stone-200 dark:border-zinc-800/85 text-stone-900 dark:text-white shadow-xs' : 'text-stone-400 hover:text-stone-700'}`}
            >
              <List className="w-3.5 h-3.5" /> LIST
            </button>
          </div>
        </div>

        {/* Categorized Filter Tabs */}
        <div className="w-full overflow-x-auto flex gap-1 scrollbar-none border-t border-stone-100 dark:border-zinc-800 pt-4">
          {statusCategories.map(col => {
            const count = col === 'All' ? events.length : events.filter(e => e.status === col).length;
            const isSelected = activeStatus === col;
            return (
              <button
                key={col}
                onClick={() => setActiveStatus(col)}
                className={`flex items-center gap-2 px-3 py-2 text-xs font-semibold tracking-wide transition-all border rounded-xl cursor-pointer ${
                  isSelected 
                    ? 'bg-[#B55A47] border-[#B55A47] text-white font-bold' 
                    : 'bg-stone-50 dark:bg-black border-stone-200 dark:border-zinc-800/85 text-stone-500 dark:text-zinc-400 hover:text-stone-800 dark:hover:text-white hover:border-stone-300 dark:hover:border-zinc-700'
                }`}
              >
                <span>{col === 'All' ? 'Show All' : col}</span>
                <span className={`px-1.5 py-0.5 text-[9px] rounded-full font-bold ${
                  isSelected ? 'bg-white/20 text-white' : 'bg-stone-200 dark:bg-[#0D0D0F] dark:border dark:border-zinc-800 text-stone-500'
                }`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>

      </div>

      {/* Main Workspace Feed */}
      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-24 gap-3">
          <div className="w-4 h-4 border border-t-transparent border-stone-950 dark:border-white rounded-full animate-spin"></div>
          <span className="text-stone-400 text-xs font-mono uppercase tracking-widest">Awaiting local syncing...</span>
        </div>
      ) : processedEvents.length === 0 ? (
        <div className="text-center py-20 border border-dashed rounded-3xl border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#0D0D0F] shadow-sm">
          <span className="text-stone-400 text-xs font-mono uppercase tracking-widest block mb-4">No matching events logged</span>
          <button
            onClick={() => setIsModalOpen(true)}
            className="px-4 py-2 bg-stone-900 hover:bg-stone-850 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-black text-xs font-mono tracking-wider rounded-xl transition-colors shadow-sm cursor-pointer"
          >
            ADD FIRST EVENT
          </button>
        </div>
      ) : viewMode === 'list' ? (
        <div className="flex flex-col gap-4">
          {processedEvents.map(event => (
            <EventCard
              key={event.id}
              event={event}
              onEdit={(e) => { setEditingEvent(e); setIsModalOpen(true); }}
              onDelete={handleDeleteEvent}
              onStatusChange={handleStatusChange}
              layout="list"
            />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {processedEvents.map(event => (
            <EventCard
              key={event.id}
              event={event}
              onEdit={(e) => { setEditingEvent(e); setIsModalOpen(true); }}
              onDelete={handleDeleteEvent}
              onStatusChange={handleStatusChange}
              layout="grid"
            />
          ))}
        </div>
      )}

      {/* Settings Modal */}
      <EventModal
        isOpen={isModalOpen}
        onClose={() => { setIsModalOpen(false); setEditingEvent(null); }}
        onSave={handleSaveEvent}
        eventToEdit={editingEvent}
      />
    </div>
  );
}