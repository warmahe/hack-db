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
  ArrowLeft, ArrowRight, X, AlertCircle
} from 'lucide-react';
import { format, parseISO, isPast } from 'date-fns';
import { useToast } from '../../components/ToastProvider';

const COLUMNS: Array<{ key: BoardCard['status']; label: string; color: string }> = [
  { key: 'todo', label: 'To Do', color: '#4f46e5' },
  { key: 'in_progress', label: 'In Progress', color: '#f59e0b' },
  { key: 'review', label: 'Under Review', color: '#8b5cf6' },
  { key: 'done', label: 'Completed', color: '#10b981' }
];

const PRIORITIES = {
  high: { label: 'High', dot: '#ef4444', text: '#dc2626', bg: '#fef2f2' },
  medium: { label: 'Medium', dot: '#f59e0b', text: '#d97706', bg: '#fffbeb' },
  low: { label: 'Low', dot: '#9ca3af', text: '#6b7280', bg: 'var(--surface-2)' }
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
    setTimeout(() => {
      setMounted(true);
      loadData();
    }, 0);
    
    // Listen for updates from other components
    const handleUpdate = () => {
      loadData();
    };
    window.addEventListener('activity_log_updated', handleUpdate);
    return () => window.removeEventListener('activity_log_updated', handleUpdate);
  }, [loadData]);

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
      
      // Dispatch log update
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
      // Optimistic state update for immediate user feedback
      setCards(prev => prev.map(c => c.id === id ? { ...c, status: newStatus } : c));

      await saveBoardCard({
        ...card,
        status: newStatus
      });
      await loadData();
      showToast(`Moved to ${COLUMNS.find(col => col.key === newStatus)?.label}`, 'success');
      window.dispatchEvent(new CustomEvent('activity_log_updated'));
    } catch (err) {
      console.error('Error moving card:', err);
      showToast('Failed to move card', 'error');
      // Rollback on failure
      loadData();
    }
  }, [cards, loadData, showToast]);

  // ── Drag & Drop Handlers ─────────────────────────────
  const onDragStart = (e: React.DragEvent, cardId: string) => {
    e.dataTransfer.setData('text/plain', cardId);
  };

  const onDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const onDrop = (e: React.DragEvent, status: BoardCard['status']) => {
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
        className="sticky top-0 z-30"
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
            <h1 style={{ fontSize: '15px', fontWeight: 600, color: 'var(--text-primary)' }}>
              Project Kanban Board
            </h1>
            <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
              Manage and sequence your tasks across lanes. Drag cards to update progress.
            </p>
          </div>

          {/* Filters and Search toolbar */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-tertiary)' }} />
              <input
                type="text"
                placeholder="Search tasks..."
                className="input py-1 text-xs"
                style={{ paddingLeft: '26px', width: '160px' }}
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </div>

            <select
              className="select py-1 text-xs"
              style={{ padding: '3px 20px 3px 6px', maxWidth: '150px' }}
              value={selectedHackathonFilter}
              onChange={e => setSelectedHackathonFilter(e.target.value)}
            >
              <option value="All">All Hackathons</option>
              {hackathons.map(h => (
                <option key={h.id} value={h.id}>{h.event_name}</option>
              ))}
            </select>

            <select
              className="select py-1 text-xs"
              style={{ padding: '3px 20px 3px 6px', width: '110px' }}
              value={selectedPriorityFilter}
              onChange={e => setSelectedPriorityFilter(e.target.value)}
            >
              <option value="All">All Priorities</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>

            <button
              onClick={() => handleOpenAddModal('todo')}
              className="btn-primary py-1 text-xs"
              style={{ padding: '4px 10px' }}
            >
              <Plus size={13} />
              <span>Create Card</span>
            </button>
          </div>
        </div>
      </header>

      {/* Kanban Board Container */}
      <main className="flex-1 overflow-x-auto p-4 sm:p-6" style={{ maxWidth: '1200px', margin: '0 auto', width: '100%' }}>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 items-start min-w-[280px]">
          {COLUMNS.map(column => {
            const colCards = filteredCards.filter(c => c.status === column.key);
            return (
              <div
                key={column.key}
                className="flex flex-col max-h-[80vh] rounded border bg-surface-0"
                style={{ borderColor: 'var(--border)' }}
                onDragOver={onDragOver}
                onDrop={(e) => onDrop(e, column.key)}
              >
                {/* Column Title Header */}
                <div
                  className="flex items-center justify-between p-3 border-b shrink-0"
                  style={{ borderBottomColor: 'var(--border)' }}
                >
                  <div className="flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full" style={{ background: column.color }} />
                    <h3 className="text-xs font-semibold text-primary">{column.label}</h3>
                    <span
                      className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-surface-2"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {colCards.length}
                    </span>
                  </div>
                  <button
                    onClick={() => handleOpenAddModal(column.key)}
                    className="btn-icon p-1 w-6 h-6"
                    title={`Add card to ${column.label}`}
                  >
                    <Plus size={13} />
                  </button>
                </div>

                {/* Column Cards List */}
                <div className="flex-1 overflow-y-auto p-2.5 space-y-2 min-h-[150px] scrollbar-none">
                  {colCards.length === 0 ? (
                    <div className="text-center py-8 text-[11px] italic" style={{ color: 'var(--text-tertiary)' }}>
                      Drag tasks here or click +
                    </div>
                  ) : (
                    colCards.map(card => {
                      const isPastDue = card.due_date && isPast(parseISO(card.due_date)) && card.status !== 'done' && !card.due_date.startsWith(new Date().toISOString().split('T')[0]);
                      const hackName = card.hackathon_id ? hackathonNames[card.hackathon_id] : null;
                      const currentColumnIndex = COLUMNS.findIndex(col => col.key === card.status);
                      
                      return (
                        <div
                          key={card.id}
                          draggable
                          onDragStart={(e) => onDragStart(e, card.id)}
                          className="card p-3 space-y-2.5 hover:shadow-sm transition-shadow cursor-grab active:cursor-grabbing relative group bg-surface-0 border"
                          style={{
                            borderColor: 'var(--border)',
                            borderLeft: `3px solid ${PRIORITIES[card.priority].dot}`,
                            borderRadius: '4px'
                          }}
                        >
                          {/* Card Header: Priority & Quick Shift Arrows */}
                          <div className="flex items-center justify-between">
                            <span
                              className="text-[9px] font-semibold px-2 py-0.5 rounded border flex items-center"
                              style={{
                                color: PRIORITIES[card.priority].text,
                                borderColor: 'rgba(0,0,0,0.04)',
                                background: PRIORITIES[card.priority].bg
                              }}
                            >
                              <span className="w-1 h-1 rounded-full mr-1" style={{ background: PRIORITIES[card.priority].dot }} />
                              {PRIORITIES[card.priority].label}
                            </span>

                            {/* Shift Arrow Buttons (Mobile-friendly shifting) */}
                            <div className="flex items-center gap-1 opacity-60 md:opacity-0 group-hover:opacity-100 transition-opacity">
                              {currentColumnIndex > 0 && (
                                <button
                                  onClick={(e) => { e.stopPropagation(); handleShiftCard(card, 'left'); }}
                                  className="btn-icon p-0.5 hover:bg-surface-2 text-stone-500 rounded"
                                  title="Move Left"
                                >
                                  <ArrowLeft size={10} />
                                </button>
                              )}
                              {currentColumnIndex < COLUMNS.length - 1 && (
                                <button
                                  onClick={(e) => { e.stopPropagation(); handleShiftCard(card, 'right'); }}
                                  className="btn-icon p-0.5 hover:bg-surface-2 text-stone-500 rounded"
                                  title="Move Right"
                                >
                                  <ArrowRight size={10} />
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Card Body */}
                          <div onClick={() => handleOpenEditModal(card)} className="cursor-pointer space-y-1">
                            <h4 className="text-xs font-semibold leading-snug break-words text-primary line-clamp-2">
                              {card.title}
                            </h4>
                            {card.description && (
                              <p className="text-[10px] leading-relaxed break-words text-secondary line-clamp-3">
                                {card.description}
                              </p>
                            )}
                          </div>

                          {/* Card Footer: Metadata (Due dates / Linked Hackathon) */}
                          <div className="flex flex-col gap-1.5 pt-1.5 border-t text-[10px]" style={{ borderColor: 'var(--border)' }}>
                            {hackName && (
                              <div className="flex items-center gap-1 text-[9px] truncate font-medium" style={{ color: 'var(--text-secondary)' }}>
                                <span className="bg-indigo-50 dark:bg-indigo-950/40 px-1 rounded truncate" style={{ color: 'var(--color-accent)' }}>
                                  {hackName}
                                </span>
                              </div>
                            )}
                            
                            <div className="flex items-center justify-between gap-2 mt-0.5 text-stone-400">
                              {card.due_date ? (
                                <div className="flex items-center gap-1" style={{ color: isPastDue ? '#ef4444' : 'var(--text-secondary)' }}>
                                  <Calendar size={10} />
                                  <span className={isPastDue ? 'font-semibold' : ''}>
                                    {format(parseISO(card.due_date), 'dd MMM')}
                                  </span>
                                  {isPastDue && <AlertCircle size={9} className="text-red-500 shrink-0" />}
                                </div>
                              ) : (
                                <span />
                              )}

                              {/* Edit & Delete Action Buttons */}
                              <div className="flex items-center gap-1 md:opacity-0 group-hover:opacity-100 transition-opacity">
                                <button
                                  onClick={(e) => { e.stopPropagation(); handleOpenEditModal(card); }}
                                  className="text-stone-500 hover:text-primary p-0.5"
                                  title="Edit"
                                >
                                  <Pencil size={11} />
                                </button>
                                <button
                                  onClick={(e) => { e.stopPropagation(); handleDeleteCard(card.id); }}
                                  className="text-red-500 hover:text-red-600 p-0.5"
                                  title="Delete"
                                >
                                  <Trash2 size={11} />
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
      </main>

      {/* ── CARD FORM MODAL ── */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]"
          style={{ animation: 'fade-in 120ms ease-out' }}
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
              className="flex items-center justify-between px-4 py-3 border-b shrink-0"
              style={{ borderColor: 'var(--border)' }}
            >
              <h2 className="text-xs font-semibold text-primary">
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
              <div className="flex items-center justify-end gap-2 pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="btn-ghost py-1 text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-primary py-1 text-xs"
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
