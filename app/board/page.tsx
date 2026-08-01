// app/board/page.tsx
'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  getBoardCards,
  saveBoardCard,
  deleteBoardCard,
  getHackathons,
  BoardCard,
  initializeDB
} from '../../lib/localStorageDB';
import { HackathonEvent } from '../../types';
import {
  Plus, Search, Pencil, Trash2, Calendar,
  ArrowLeft, ArrowRight, X, AlertCircle, Eye, EyeOff
} from 'lucide-react';
import { format, parseISO, isPast } from 'date-fns';
import { useToast } from '../../components/ToastProvider';
import { motion, AnimatePresence } from 'framer-motion';

const COLUMNS: Array<{ key: BoardCard['status']; label: string; color: string }> = [
  { key: 'todo', label: 'To Do', color: '#71717a' },
  { key: 'in_progress', label: 'In Progress', color: '#09090b' },
  { key: 'review', label: 'Under Review', color: '#52525b' },
  { key: 'done', label: 'Completed', color: '#27272a' }
];

const PRIORITIES = {
  high: { label: 'High', dot: '#ef4444', text: '#ef4444', bg: 'rgba(239, 68, 68, 0.08)' },
  medium: { label: 'Medium', dot: '#f59e0b', text: '#f59e0b', bg: 'rgba(245, 158, 11, 0.08)' },
  low: { label: 'Low', dot: '#3b82f6', text: '#3b82f6', bg: 'rgba(59, 130, 246, 0.08)' }
};

export default function KanbanBoardPage() {
  const { showToast } = useToast();
  const [cards, setCards] = useState<BoardCard[]>([]);
  const [hackathons, setHackathons] = useState<HackathonEvent[]>([]);
  const [search, setSearch] = useState('');
  const [selectedHackathonFilter, setSelectedHackathonFilter] = useState<string>('All');
  const [selectedPriorityFilter, setSelectedPriorityFilter] = useState<string>('All');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCard, setEditingCard] = useState<BoardCard | null>(null);
  const [mounted, setMounted] = useState(false);

  // Focus Mode & Mobile Column Tracking
  const [isFocusMode, setIsFocusMode] = useState(false);
  const [activeColumnKey, setActiveColumnKey] = useState<BoardCard['status']>('todo');
  const [draggedOverColumn, setDraggedOverColumn] = useState<string | null>(null);

  // Form states
  const [formTitle, setFormTitle] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formStatus, setFormStatus] = useState<BoardCard['status']>('todo');
  const [formPriority, setFormPriority] = useState<BoardCard['priority']>('medium');
  const [formDueDate, setFormDueDate] = useState('');
  const [formHackathonId, setFormHackathonId] = useState('');

  // ── Data Fetching ────────────────────────────────────
  const loadData = useCallback(async () => {
    try {
      initializeDB();
      const [cardsData, hackathonsData] = await Promise.all([
        getBoardCards(),
        getHackathons()
      ]);
      setCards(cardsData);
      setHackathons(hackathonsData);
    } catch (err) {
      console.error('Error loading Kanban data:', err);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      setMounted(true);
      loadData();
    }, 0);
    
    // Listen for updates from other components
    const handleUpdate = () => {
      loadData();
    };
    window.addEventListener('activity_log_updated', handleUpdate);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('activity_log_updated', handleUpdate);
    };
  }, [loadData]);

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

  // ── Open Modal for Creation ──────────────────────────
  const handleOpenAddModal = (status: BoardCard['status']) => {
    setEditingCard(null);
    setFormTitle('');
    setFormDescription('');
    setFormStatus(status);
    setFormPriority('medium');
    setFormDueDate('');
    setFormHackathonId('');
    setIsModalOpen(true);
  };

  // ── Open Modal for Editing ───────────────────────────
  const handleOpenEditModal = (card: BoardCard) => {
    setEditingCard(card);
    setFormTitle(card.title);
    setFormDescription(card.description);
    setFormStatus(card.status);
    setFormPriority(card.priority);
    setFormDueDate(card.due_date || '');
    setFormHackathonId(card.hackathon_id || '');
    setIsModalOpen(true);
  };

  // ── Save Form Submit ──────────────────────────────────
  const handleSaveCardSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) return;

    try {
      await saveBoardCard({
        id: editingCard?.id,
        title: formTitle.trim(),
        description: formDescription.trim(),
        status: formStatus,
        priority: formPriority,
        due_date: formDueDate || undefined,
        hackathon_id: formHackathonId || undefined
      });
      setIsModalOpen(false);
      setEditingCard(null);
      await loadData();
      showToast(editingCard ? 'Card updated' : 'Card added', 'success');
      window.dispatchEvent(new CustomEvent('activity_log_updated'));
    } catch (err) {
      console.error('Error saving Kanban card:', err);
      showToast('Failed to save card', 'error');
    }
  };

  // ── Delete Card ──────────────────────────────────────
  const handleDeleteCard = async (id: string) => {
    if (!confirm('Remove this card from task board?')) return;
    try {
      await deleteBoardCard(id);
      await loadData();
      showToast('Card deleted', 'info');
      window.dispatchEvent(new CustomEvent('activity_log_updated'));
    } catch (err) {
      console.error('Error deleting card:', err);
      showToast('Failed to delete card', 'error');
    }
  };

  // ── Move Card (Drag & Drop or Arrow click) ───────────
  const handleMoveCard = useCallback(async (id: string, newStatus: BoardCard['status']) => {
    const card = cards.find(c => c.id === id);
    if (!card || card.status === newStatus) return;

    try {
      setCards(prev => prev.map(c => c.id === id ? { ...c, status: newStatus } : c));
      await saveBoardCard({ ...card, status: newStatus });
      await loadData();
      showToast(`Moved to ${COLUMNS.find(col => col.key === newStatus)?.label}`, 'success');
      window.dispatchEvent(new CustomEvent('activity_log_updated'));
    } catch (err) {
      console.error('Error moving card:', err);
      showToast('Failed to move card', 'error');
      loadData();
    }
  }, [cards, loadData, showToast]);

  // ── Drag & Drop Handlers ─────────────────────────────
  const onDragStart = (e: React.DragEvent, cardId: string) => {
    e.dataTransfer.setData('text/plain', cardId);
  };

  const onDragOver = (e: React.DragEvent, key: string) => {
    e.preventDefault();
    if (draggedOverColumn !== key) {
      setDraggedOverColumn(key);
    }
  };

  const onDragLeave = () => {
    setDraggedOverColumn(null);
  };

  const onDrop = (e: React.DragEvent, status: BoardCard['status']) => {
    e.preventDefault();
    setDraggedOverColumn(null);
    const cardId = e.dataTransfer.getData('text/plain');
    if (cardId) {
      handleMoveCard(cardId, status);
    }
  };

  // ── Shift Card Step (Arrows) ──────────────────────────
  const handleShiftCard = (card: BoardCard, direction: 'left' | 'right') => {
    const currentIndex = COLUMNS.findIndex(col => col.key === card.status);
    if (currentIndex === -1) return;

    let targetIndex = direction === 'left' ? currentIndex - 1 : currentIndex + 1;
    if (targetIndex < 0) targetIndex = 0;
    if (targetIndex >= COLUMNS.length) targetIndex = COLUMNS.length - 1;

    if (targetIndex !== currentIndex) {
      handleMoveCard(card.id, COLUMNS[targetIndex].key);
    }
  };

  // ── Filter Cards ─────────────────────────────────────
  const filteredCards = useMemo(() => {
    return cards.filter(card => {
      const q = search.toLowerCase();
      const matchSearch = !q ||
        card.title.toLowerCase().includes(q) ||
        card.description.toLowerCase().includes(q);
      const matchHackathon = selectedHackathonFilter === 'All' || card.hackathon_id === selectedHackathonFilter;
      const matchPriority = selectedPriorityFilter === 'All' || card.priority === selectedPriorityFilter;
      return matchSearch && matchHackathon && matchPriority;
    });
  }, [cards, search, selectedHackathonFilter, selectedPriorityFilter]);

  // Get hackathon name mapping
  const hackathonNames = useMemo(() => {
    const map: Record<string, string> = {};
    hackathons.forEach(h => {
      if (h.id) map[h.id] = h.event_name;
    });
    return map;
  }, [hackathons]);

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
    <div className="min-h-screen flex flex-col" style={{ background: 'var(--surface-1)' }}>
      {/* Top Header */}
      <header
        className="sticky top-0 z-30 transition-all duration-300"
        style={{
          background: 'var(--surface-0)',
          borderBottom: '1px solid var(--border)',
          backdropFilter: 'blur(8px)',
        }}
      >
        <div
          className="flex flex-col md:flex-row md:items-center justify-between gap-3 px-4 sm:px-6 py-2.5"
          style={{ maxWidth: '1200px', margin: '0 auto' }}
        >
          <div>
            <h1 className="text-[15px] font-bold text-primary">
              Project Kanban Board
            </h1>
            <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
              Manage and sequence your tasks across lanes. Drag cards to update progress.
            </p>
          </div>

          {/* Filters, Focus Mode, and Search toolbar */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-tertiary)' }} />
              <input
                type="text"
                placeholder="Search tasks..."
                className="input py-1 text-xs"
                style={{ paddingLeft: '26px', width: '150px' }}
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </div>

            <select
              className="select py-1 text-xs"
              style={{ padding: '3px 20px 3px 6px', maxWidth: '140px' }}
              value={selectedHackathonFilter}
              onChange={e => setSelectedHackathonFilter(e.target.value)}
            >
              <option value="All">All Projects</option>
              {hackathons.map(h => (
                <option key={h.id} value={h.id}>{h.event_name}</option>
              ))}
            </select>

            <select
              className="select py-1 text-xs"
              style={{ padding: '3px 20px 3px 6px', width: '100px' }}
              value={selectedPriorityFilter}
              onChange={e => setSelectedPriorityFilter(e.target.value)}
            >
              <option value="All">Priorities</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>

            {/* Focus Mode Toggle */}
            <button
              onClick={() => setIsFocusMode(!isFocusMode)}
              className="btn-secondary py-1 text-xs font-bold"
              style={{
                padding: '4px 10px',
                borderColor: isFocusMode ? 'var(--text-primary)' : 'var(--border)',
                background: isFocusMode ? 'var(--surface-3)' : 'var(--surface-0)'
              }}
              title="Toggle Focus Mode"
            >
              {isFocusMode ? <EyeOff size={13} className="mr-1 inline" /> : <Eye size={13} className="mr-1 inline" />}
              <span>{isFocusMode ? 'Unfocus' : 'Focus'}</span>
            </button>

            <button
              onClick={() => handleOpenAddModal('todo')}
              className="btn-primary py-1 text-xs"
              style={{ padding: '5px 12px' }}
            >
              <Plus size={13} />
              <span>Create Card</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Kanban Content */}
      <main className="flex-1 overflow-x-auto p-4 sm:p-6" style={{ maxWidth: '1200px', margin: '0 auto', width: '100%' }}>
        
        {/* Horizontal Tab Switcher (Visible on Mobile OR when Focus Mode is active) */}
        <div className={(isFocusMode ? 'flex' : 'flex md:hidden') + " border-b border-zinc-200 dark:border-zinc-800 mb-4 items-center overflow-x-auto scrollbar-none shrink-0"}>
          {COLUMNS.map(column => {
            const count = filteredCards.filter(c => c.status === column.key).length;
            const isTabActive = activeColumnKey === column.key;
            return (
              <button
                key={column.key}
                onClick={() => setActiveColumnKey(column.key)}
                className={`flex-1 py-2 text-center text-xs font-bold border-b-2 transition-all whitespace-nowrap px-3 ${
                  isTabActive
                    ? 'border-zinc-900 dark:border-zinc-100 text-zinc-900 dark:text-zinc-100'
                    : 'border-transparent text-zinc-400 dark:text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300'
                }`}
              >
                {column.label} <span className="opacity-60 font-mono text-[10px] ml-1">({count})</span>
              </button>
            );
          })}
        </div>

        {/* Kanban grid columns */}
        <div className={isFocusMode ? 'flex flex-col w-full max-w-lg mx-auto' : 'hidden md:grid md:grid-cols-2 lg:grid-cols-4 gap-4 items-start w-full'}>
          <AnimatePresence mode="popLayout">
            {COLUMNS.filter(col => !isFocusMode || col.key === activeColumnKey).map(column => {
              const colCards = filteredCards.filter(c => c.status === column.key);
              const isProgressCol = column.key === 'in_progress';
              return (
                <div
                  key={column.key}
                  className={`flex flex-col max-h-[75vh] rounded border bg-surface-0 transition-all duration-200 ${
                    isProgressCol ? 'border-zinc-400 dark:border-zinc-600 shadow-[0_0_12px_rgba(0,0,0,0.03)] dark:shadow-[0_0_12px_rgba(255,255,255,0.03)]' : ''
                  }`}
                  style={{ borderColor: isProgressCol ? undefined : 'var(--border)' }}
                  onDragOver={(e) => onDragOver(e, column.key)}
                  onDragLeave={onDragLeave}
                  onDrop={(e) => onDrop(e, column.key)}
                >
                  {/* Column Header */}
                  <div
                    className="flex items-center justify-between p-3 border-b shrink-0 bg-surface-1"
                    style={{ borderBottomColor: 'var(--border)' }}
                  >
                    <div className="flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full" style={{ background: isProgressCol ? 'var(--text-primary)' : column.color }} />
                      <h3 className="text-[13.5px] font-bold text-primary">{column.label}</h3>
                      <span
                        className="text-[11.5px] font-bold px-2 py-0.5 rounded bg-surface-2"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        {colCards.length}
                      </span>
                    </div>
                    <button
                      onClick={() => handleOpenAddModal(column.key)}
                      className="btn-icon p-1 w-6 h-6 hover:bg-surface-2 rounded"
                      title={`Add card to ${column.label}`}
                    >
                      <Plus size={13} />
                    </button>
                  </div>

                  {/* Column Cards List */}
                  <div className="flex-1 overflow-y-auto p-2.5 space-y-2 min-h-[180px] scrollbar-none">
                    {/* Drag Ghost Placeholder */}
                    {draggedOverColumn === column.key && (
                      <div className="border-2 border-dashed border-zinc-200 dark:border-zinc-700/80 rounded-lg h-20 flex items-center justify-center text-xs text-zinc-400 dark:text-zinc-500 bg-zinc-50/50 dark:bg-zinc-800/10 transition-all">
                        Drop task here
                      </div>
                    )}

                    {colCards.length === 0 && draggedOverColumn !== column.key ? (
                      <div className="text-center py-10 text-[11.5px] italic" style={{ color: 'var(--text-tertiary)' }}>
                        Drag tasks here or click +
                      </div>
                    ) : (
                      <AnimatePresence>
                        {colCards.map(card => {
                          const isPastDue = card.due_date && isPast(parseISO(card.due_date)) && card.status !== 'done' && !card.due_date.startsWith(new Date().toISOString().split('T')[0]);
                          const hackName = card.hackathon_id ? hackathonNames[card.hackathon_id] : null;
                          const currentColumnIndex = COLUMNS.findIndex(col => col.key === card.status);
                          
                          return (
                            <motion.div
                              layout
                              initial={{ opacity: 0, y: 4 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, y: -4 }}
                              transition={{ duration: 0.15 }}
                              key={card.id}
                            >
                              <div
                                draggable
                                onDragStart={(e) => onDragStart(e, card.id)}
                                className="card p-3.5 space-y-2.5 hover:border-zinc-400 dark:hover:border-zinc-600 transition-all cursor-grab active:cursor-grabbing relative group bg-surface-0 border border-zinc-200 dark:border-zinc-800/80"
                                style={{
                                  borderLeft: `3px solid ${PRIORITIES[card.priority].dot}`,
                                  borderRadius: '6px'
                                }}
                              >
                                {/* Card Header: Priority & Quick Shift Arrows */}
                                <div className="flex items-center justify-between">
                                  <span
                                    className="text-[10px] font-bold px-2 py-0.5 rounded border flex items-center gap-1.5"
                                    style={{
                                      color: PRIORITIES[card.priority].text,
                                      borderColor: 'var(--border)',
                                      background: 'var(--surface-1)'
                                    }}
                                  >
                                    <span className="w-1.5 h-1.5 rounded-full mr-0.5 shrink-0 animate-pulse" style={{ background: PRIORITIES[card.priority].dot, boxShadow: `0 0 6px ${PRIORITIES[card.priority].dot}` }} />
                                    {PRIORITIES[card.priority].label}
                                  </span>

                                  {/* Shift Arrow Buttons (Mobile-friendly shifting) */}
                                  <div className="flex items-center gap-1 opacity-100 md:opacity-0 group-hover:opacity-100 transition-opacity">
                                    {currentColumnIndex > 0 && (
                                      <button
                                        onClick={(e) => { e.stopPropagation(); handleShiftCard(card, 'left'); }}
                                        className="btn-icon p-0.5 hover:bg-surface-2 text-stone-500 rounded"
                                        title="Move Left"
                                      >
                                        <ArrowLeft size={11} />
                                      </button>
                                    )}
                                    {currentColumnIndex < COLUMNS.length - 1 && (
                                      <button
                                        onClick={(e) => { e.stopPropagation(); handleShiftCard(card, 'right'); }}
                                        className="btn-icon p-0.5 hover:bg-surface-2 text-stone-500 rounded"
                                        title="Move Right"
                                      >
                                        <ArrowRight size={11} />
                                      </button>
                                    )}
                                  </div>
                                </div>

                                {/* Card Body */}
                                <div onClick={() => handleOpenEditModal(card)} className="cursor-pointer space-y-1.5">
                                   <h4 className="text-[13.5px] font-bold leading-snug break-words text-primary line-clamp-2">
                                     {card.title}
                                   </h4>
                                   {card.description && (
                                     <p className="text-[11.5px] leading-relaxed break-words text-secondary line-clamp-3">
                                       {card.description}
                                     </p>
                                   )}
                                </div>

                                {/* Card Footer: Metadata (Due dates / Linked Hackathon) */}
                                <div className="flex flex-col gap-1.5 pt-2 border-t text-[10.5px]" style={{ borderColor: 'var(--border)' }}>
                                  {hackName && (
                                    <div className="flex items-center gap-1 truncate font-medium">
                                      <span className="bg-zinc-100 dark:bg-zinc-800 text-zinc-950 dark:text-zinc-100 border border-zinc-200 dark:border-zinc-700/60 px-2 py-0.5 rounded truncate text-[10px]">
                                        {hackName}
                                      </span>
                                    </div>
                                  )}
                                  
                                  <div className="flex items-center justify-between gap-2 mt-0.5 text-stone-400">
                                    {card.due_date ? (
                                      <div className="flex items-center gap-1" style={{ color: isPastDue ? '#ef4444' : 'var(--text-secondary)' }}>
                                        <Calendar size={11} />
                                        <span className={isPastDue ? 'font-semibold' : ''}>
                                          {format(parseISO(card.due_date), 'dd MMM')}
                                        </span>
                                        {isPastDue && <AlertCircle size={10} className="text-red-500 shrink-0" />}
                                      </div>
                                    ) : (
                                      <span />
                                    )}

                                    {/* Edit & Delete Action Buttons */}
                                    <div className="flex items-center gap-1.5 opacity-100 md:opacity-0 group-hover:opacity-100 transition-opacity">
                                      <button
                                        onClick={(e) => { e.stopPropagation(); handleOpenEditModal(card); }}
                                        className="text-stone-500 hover:text-primary p-0.5"
                                        title="Edit"
                                      >
                                        <Pencil size={11} />
                                      </button>
                                      <button
                                        onClick={(e) => { e.stopPropagation(); handleDeleteCard(card.id); }}
                                        className="text-red-500 hover:text-red-650 p-0.5"
                                        title="Delete"
                                      >
                                        <Trash2 size={11} />
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            </motion.div>
                          );
                        })}
                      </AnimatePresence>
                    )}
                  </div>
                </div>
              );
            })}
          </AnimatePresence>
        </div>

        {/* Mobile-only view columns list (Switches based on tab when not in Focus Mode) */}
        {!isFocusMode && (
          <div className="flex md:hidden flex-col w-full gap-4">
            {COLUMNS.filter(col => col.key === activeColumnKey).map(column => {
              const colCards = filteredCards.filter(c => c.status === column.key);
              return (
                <div
                  key={column.key}
                  className="flex flex-col rounded border bg-surface-0 border-zinc-250 dark:border-zinc-800"
                  onDragOver={(e) => onDragOver(e, column.key)}
                  onDragLeave={onDragLeave}
                  onDrop={(e) => onDrop(e, column.key)}
                >
                  <div className="flex items-center justify-between p-3.5 border-b shrink-0 bg-surface-1 border-zinc-200 dark:border-zinc-800">
                    <div className="flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full" style={{ background: column.color }} />
                      <h3 className="text-[13.5px] font-bold text-primary">{column.label}</h3>
                    </div>
                    <button
                      onClick={() => handleOpenAddModal(column.key)}
                      className="btn-icon p-1"
                    >
                      <Plus size={14} />
                    </button>
                  </div>

                  <div className="p-3 space-y-2 min-h-[220px]">
                    {colCards.length === 0 ? (
                      <div className="text-center py-12 text-xs italic text-zinc-400 dark:text-zinc-500">
                        No cards in this lane
                      </div>
                    ) : (
                      colCards.map(card => {
                        const isPastDue = card.due_date && isPast(parseISO(card.due_date)) && card.status !== 'done' && !card.due_date.startsWith(new Date().toISOString().split('T')[0]);
                        const hackName = card.hackathon_id ? hackathonNames[card.hackathon_id] : null;
                        const currentColumnIndex = COLUMNS.findIndex(col => col.key === card.status);

                        return (
                          <div
                            key={card.id}
                            className="card p-3.5 space-y-2.5 relative bg-surface-0 border border-zinc-200 dark:border-zinc-800/80"
                            style={{
                              borderLeft: `3px solid ${PRIORITIES[card.priority].dot}`,
                              borderRadius: '6px'
                            }}
                          >
                            <div className="flex items-center justify-between">
                              <span
                                className="text-[10px] font-bold px-2 py-0.5 rounded border flex items-center gap-1.5"
                                style={{
                                  color: PRIORITIES[card.priority].text,
                                  borderColor: 'var(--border)',
                                  background: 'var(--surface-1)'
                                }}
                              >
                                <span className="w-1.5 h-1.5 rounded-full shrink-0 animate-pulse" style={{ background: PRIORITIES[card.priority].dot, boxShadow: `0 0 6px ${PRIORITIES[card.priority].dot}` }} />
                                {PRIORITIES[card.priority].label}
                              </span>

                              <div className="flex items-center gap-2">
                                {currentColumnIndex > 0 && (
                                  <button
                                    onClick={() => handleShiftCard(card, 'left')}
                                    className="btn-icon p-1 hover:bg-surface-2"
                                  >
                                    <ArrowLeft size={12} />
                                  </button>
                                )}
                                {currentColumnIndex < COLUMNS.length - 1 && (
                                  <button
                                    onClick={() => handleShiftCard(card, 'right')}
                                    className="btn-icon p-1 hover:bg-surface-2"
                                  >
                                    <ArrowRight size={12} />
                                  </button>
                                )}
                              </div>
                            </div>

                            <div onClick={() => handleOpenEditModal(card)} className="cursor-pointer space-y-1">
                              <h4 className="text-[13.5px] font-bold text-primary leading-snug">{card.title}</h4>
                              {card.description && (
                                <p className="text-[11.5px] text-secondary leading-relaxed">{card.description}</p>
                              )}
                            </div>

                            <div className="flex flex-col gap-1.5 pt-2 border-t text-[10.5px] border-zinc-100 dark:border-zinc-800">
                              {hackName && (
                                <div className="truncate font-semibold">
                                  <span className="bg-zinc-100 dark:bg-zinc-800 text-zinc-950 dark:text-zinc-100 border border-zinc-200 dark:border-zinc-700/60 px-2 py-0.5 rounded text-[10px]">
                                    {hackName}
                                  </span>
                                </div>
                              )}

                              <div className="flex items-center justify-between text-zinc-400">
                                {card.due_date ? (
                                  <div className="flex items-center gap-1" style={{ color: isPastDue ? '#ef4444' : 'var(--text-secondary)' }}>
                                    <Calendar size={11} />
                                    <span>{format(parseISO(card.due_date), 'dd MMM')}</span>
                                  </div>
                                ) : (
                                  <span />
                                )}

                                <div className="flex items-center gap-2">
                                  <button
                                    onClick={() => handleOpenEditModal(card)}
                                    className="text-stone-500 hover:text-primary p-0.5"
                                  >
                                    <Pencil size={12} />
                                  </button>
                                  <button
                                    onClick={() => handleDeleteCard(card.id)}
                                    className="text-red-500 hover:text-red-650 p-0.5"
                                  >
                                    <Trash2 size={12} />
                                  </button>
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

      </main>

      {/* Floating Action Button (FAB) at bottom-right for Viewports < 768px */}
      <div className="md:hidden fixed bottom-18 right-6 z-40">
        <button
          onClick={() => handleOpenAddModal(activeColumnKey)}
          className="w-12 h-12 rounded-full flex items-center justify-center shadow-lg bg-zinc-950 dark:bg-zinc-50 text-zinc-50 dark:text-zinc-950 hover:bg-zinc-900 dark:hover:bg-zinc-100 transition-colors"
          title="Add task card"
        >
          <Plus size={22} strokeWidth={2.5} />
        </button>
      </div>

      {/* ── CARD FORM MODAL ── */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-[1.5px]"
          onClick={(e) => { if (e.target === e.currentTarget) setIsModalOpen(false); }}
        >
          <div
            className="w-full flex flex-col bg-surface-0 border rounded-lg shadow-xl overflow-hidden"
            style={{
              maxWidth: '480px',
              borderColor: 'var(--border)',
              animation: 'modal-in 150ms ease-out',
            }}
          >
            {/* Modal Header */}
            <div
              className="flex items-center justify-between px-4 py-3 border-b shrink-0 bg-surface-1"
              style={{ borderColor: 'var(--border)' }}
            >
              <h2 className="text-xs font-bold text-primary">
                {editingCard ? 'Edit Board Task Card' : 'Create Task Board Card'}
              </h2>
              <button onClick={() => setIsModalOpen(false)} className="btn-icon">
                <X size={14} />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleSaveCardSubmit} className="flex-1 p-4 space-y-3.5">
              <div>
                <label className="label">Card Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Research API Limits"
                  className="input text-xs"
                  value={formTitle}
                  onChange={e => setFormTitle(e.target.value)}
                />
              </div>

              <div>
                <label className="label">Description</label>
                <textarea
                  rows={3}
                  placeholder="Provide checklist or details..."
                  className="input text-xs"
                  style={{ resize: 'vertical', minHeight: '64px' }}
                  value={formDescription}
                  onChange={e => setFormDescription(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Column Status</label>
                  <select
                    className="select w-full text-xs"
                    value={formStatus}
                    onChange={e => setFormStatus(e.target.value as BoardCard['status'])}
                  >
                    <option value="todo">To Do</option>
                    <option value="in_progress">In Progress</option>
                    <option value="review">Under Review</option>
                    <option value="done">Completed</option>
                  </select>
                </div>

                <div>
                  <label className="label">Priority</label>
                  <select
                    className="select w-full text-xs"
                    value={formPriority}
                    onChange={e => setFormPriority(e.target.value as BoardCard['priority'])}
                  >
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Due Date</label>
                  <input
                    type="date"
                    className="input text-xs"
                    value={formDueDate}
                    onChange={e => setFormDueDate(e.target.value)}
                  />
                </div>

                <div>
                  <label className="label">Linked Hackathon</label>
                  <select
                    className="select w-full text-xs"
                    value={formHackathonId}
                    onChange={e => setFormHackathonId(e.target.value)}
                  >
                    <option value="">None</option>
                    {hackathons.map(h => (
                      <option key={h.id} value={h.id}>{h.event_name}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-2 pt-3 border-t" style={{ borderColor: 'var(--border)' }}>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="btn-ghost py-1.5 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-primary py-1.5 text-xs font-bold"
                >
                  {editingCard ? 'Save Changes' : 'Create Card'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
