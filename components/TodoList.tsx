// components/TodoList.tsx
'use client';

import React, { useState, useEffect, useRef } from 'react';
import { supabase } from '../lib/supabaseClient';
import { Plus, Trash2, Check, CornerDownLeft, Loader2 } from 'lucide-react';
import { format } from 'date-fns';

export interface TodoItem {
  id: string;
  text: string;
  is_completed: boolean;
  priority: 'high' | 'medium' | 'low';
  created_at: string;
}

const P = {
  high:   { label: 'High',   dot: '#ef4444', text: '#dc2626', bg: '#fef2f2' },
  medium: { label: 'Medium', dot: '#f59e0b', text: '#d97706', bg: '#fffbeb' },
  low:    { label: 'Low',    dot: '#9ca3af', text: '#6b7280', bg: 'var(--surface-2)' },
};

function Ring({ pct }: { pct: number }) {
  const r = 18;
  const circ = 2 * Math.PI * r;
  const dash = (pct / 100) * circ;
  return (
    <svg width="44" height="44" viewBox="0 0 44 44" style={{ transform: 'rotate(-90deg)' }}>
      <circle cx="22" cy="22" r={r} fill="none" stroke="var(--surface-3)" strokeWidth="3" />
      <circle
        cx="22" cy="22" r={r}
        fill="none"
        stroke={pct === 100 ? '#10b981' : '#4f46e5'}
        strokeWidth="3"
        strokeDasharray={`${dash} ${circ}`}
        strokeLinecap="round"
        style={{ transition: 'stroke-dasharray 300ms ease' }}
      />
    </svg>
  );
}

export default function TodoList() {
  const [todos, setTodos] = useState<TodoItem[]>([]);
  const [input, setInput] = useState('');
  const [priority, setPriority] = useState<TodoItem['priority']>('medium');
  const [note, setNote] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSavingNote, setIsSavingNote] = useState(false);
  
  const isInitialLoad = useRef(true);
  const inputRef = useRef<HTMLInputElement>(null);

  // Fetch initial data from Supabase
  useEffect(() => {
    async function loadData() {
      setIsLoading(true);
      try {
        // Fetch todos
        const { data: todosData, error: todosError } = await supabase
          .from('todos')
          .select('*')
          .order('created_at', { ascending: false });
        
        if (todosError) throw todosError;
        if (todosData) setTodos(todosData);

        // Fetch daily note singleton
        const { data: noteData, error: noteError } = await supabase
          .from('daily_notes')
          .select('note')
          .eq('id', 'daily_note_singleton')
          .single();

        if (noteError && noteError.code !== 'PGRST116') {
          // Ignore "no rows found" error code PGRST116
          throw noteError;
        }

        if (noteData) {
          setNote(noteData.note);
        }
      } catch (err) {
        console.error('Error fetching todos/notes:', err);
      } finally {
        setIsLoading(false);
        isInitialLoad.current = false;
      }
    }
    loadData();
  }, []);

  // Debounced auto-save effect for Daily Notes
  useEffect(() => {
    if (isInitialLoad.current) return;

    const delayDebounceFn = setTimeout(async () => {
      setIsSavingNote(true);
      try {
        const { error } = await supabase
          .from('daily_notes')
          .upsert({
            id: 'daily_note_singleton',
            note: note,
            updated_at: new Date().toISOString()
          });
        
        if (error) throw error;
      } catch (err) {
        console.error('Failed to save daily note:', err);
      } finally {
        setIsSavingNote(false);
      }
    }, 8000); // 800ms debounce interval

    return () => clearTimeout(delayDebounceFn);
  }, [note]);

  // Insert a task
  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    if (!text) return;

    try {
      const { data, error } = await supabase
        .from('todos')
        .insert([{
          text,
          is_completed: false,
          priority,
          created_at: new Date().toISOString()
        }])
        .select();

      if (error) throw error;
      if (data) {
        setTodos(prev => [data[0], ...prev]);
      }
      setInput('');
      inputRef.current?.focus();
    } catch (err) {
      console.error('Error adding task:', err);
    }
  };

  // Toggle completion
  const toggle = async (id: string, currentStatus: boolean) => {
    try {
      const { error } = await supabase
        .from('todos')
        .update({ is_completed: !currentStatus })
        .eq('id', id);

      if (error) throw error;
      setTodos(prev => prev.map(t => t.id === id ? { ...t, is_completed: !currentStatus } : t));
    } catch (err) {
      console.error('Error updating task status:', err);
    }
  };

  // Remove a task
  const remove = async (id: string) => {
    try {
      const { error } = await supabase
        .from('todos')
        .delete()
        .eq('id', id);

      if (error) throw error;
      setTodos(prev => prev.filter(t => t.id !== id));
    } catch (err) {
      console.error('Error deleting task:', err);
    }
  };

  // Clear completed tasks
  const clearDone = async () => {
    try {
      const { error } = await supabase
        .from('todos')
        .delete()
        .eq('is_completed', true);

      if (error) throw error;
      setTodos(prev => prev.filter(t => !t.is_completed));
    } catch (err) {
      console.error('Error clearing completed tasks:', err);
    }
  };

  const active = todos.filter(t => !t.is_completed);
  const done   = todos.filter(t => t.is_completed);
  const pct    = todos.length > 0 ? Math.round((done.length / todos.length) * 100) : 0;

  const grouped: Record<TodoItem['priority'], TodoItem[]> = { high: [], medium: [], low: [] };
  active.forEach(t => grouped[t.priority].push(t));

  const today = format(new Date(), 'EEEE, dd MMM');

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-10 gap-2">
        <Loader2 className="w-5 h-5 animate-spin text-[#4f46e5]" />
        <span className="text-xs text-stone-400 dark:text-zinc-500 font-mono">Syncing focus board...</span>
      </div>
    );
  }

  return (
    <section style={{ animation: 'slide-up 150ms ease-out' }}>
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 style={{ fontSize: '15px', fontWeight: 600, color: 'var(--text-primary)' }}>
            Daily Focus
          </h2>
          <p style={{ fontSize: '12px', color: 'var(--text-tertiary)', marginTop: '1px' }}>
            {today}
          </p>
        </div>
        {done.length > 0 && (
          <button
            onClick={clearDone}
            className="btn-ghost"
            style={{ fontSize: '12px', padding: '4px 10px' }}
          >
            Clear completed
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 space-y-3">
          {/* Quick Add Form */}
          <form
            onSubmit={add}
            className="card flex items-center gap-2 px-3 py-2"
            style={{ borderStyle: 'dashed' }}
          >
            <Plus size={14} style={{ color: 'var(--text-tertiary)', flexShrink: 0 }} />
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={e => setInput(e.target.value)}
              placeholder="Add a task and press Enter…"
              style={{
                flex: 1,
                background: 'transparent',
                border: 'none',
                outline: 'none',
                fontSize: '13px',
                color: 'var(--text-primary)',
              }}
            />
            <div className="flex items-center gap-1 shrink-0">
              {(['high', 'medium', 'low'] as const).map(p => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPriority(p)}
                  title={P[p].label}
                  style={{
                    width: '8px', height: '8px',
                    borderRadius: '50%',
                    background: P[p].dot,
                    opacity: priority === p ? 1 : 0.3,
                    border: priority === p ? `2px solid ${P[p].dot}` : 'none',
                    outline: priority === p ? `2px solid ${P[p].dot}40` : 'none',
                    transition: 'opacity 120ms, outline 120ms',
                    cursor: 'pointer',
                    padding: 0,
                  }}
                />
              ))}
            </div>
            <button
              type="submit"
              className="btn-icon shrink-0"
              style={{ color: input.trim() ? '#4f46e5' : 'var(--text-tertiary)' }}
              title="Add task (Enter)"
            >
              <CornerDownLeft size={14} />
            </button>
          </form>

          {active.length === 0 && todos.length === 0 ? (
            <div
              className="card flex flex-col items-center justify-center py-10 text-center"
              style={{ borderStyle: 'dashed' }}
            >
              <p style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                Nothing to focus on yet
              </p>
              <p style={{ fontSize: '12px', color: 'var(--text-tertiary)', marginTop: '4px' }}>
                Add tasks above to plan your day
              </p>
            </div>
          ) : active.length === 0 ? (
            <div className="card flex flex-col items-center justify-center py-8 text-center">
              <Check size={20} style={{ color: '#10b981', marginBottom: '8px' }} strokeWidth={2.5} />
              <p style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-primary)' }}>
                All done for today
              </p>
              <p style={{ fontSize: '12px', color: 'var(--text-tertiary)', marginTop: '2px' }}>
                Great work. Clear completed or add more tasks.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {(['high', 'medium', 'low'] as const).map(p => {
                const items = grouped[p];
                if (!items.length) return null;
                return (
                  <div key={p}>
                    <div className="flex items-center gap-2 mb-1.5" style={{ paddingLeft: '2px' }}>
                      <span
                        style={{
                          width: '6px', height: '6px',
                          borderRadius: '50%',
                          background: P[p].dot,
                          display: 'inline-block',
                          flexShrink: 0,
                        }}
                      />
                      <span style={{ fontSize: '11px', fontWeight: 500, color: P[p].text }}>
                        {P[p].label}
                      </span>
                      <span style={{ fontSize: '11px', color: 'var(--text-tertiary)' }}>
                        {items.length}
                      </span>
                    </div>

                    <div className="space-y-1">
                      {items.map(todo => (
                        <TaskRow
                          key={todo.id}
                          todo={todo}
                          onToggle={() => toggle(todo.id, todo.is_completed)}
                          onRemove={remove}
                        />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {done.length > 0 && (
            <div style={{ marginTop: '8px' }}>
              <p style={{ fontSize: '11px', color: 'var(--text-tertiary)', marginBottom: '6px', paddingLeft: '2px' }}>
                Completed · {done.length}
              </p>
              <div className="space-y-1">
                {done.map(todo => (
                  <TaskRow
                    key={todo.id}
                    todo={todo}
                    onToggle={() => toggle(todo.id, todo.is_completed)}
                    onRemove={remove}
                  />
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="space-y-3">
          {/* Completion Ring Card */}
          <div className="card px-4 py-4 flex items-center gap-4">
            <div className="relative shrink-0" style={{ width: '44px', height: '44px' }}>
              <Ring pct={pct} />
              <span
                style={{
                  position: 'absolute',
                  inset: 0,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '10px',
                  fontWeight: 600,
                  color: 'var(--text-primary)',
                }}
              >
                {pct}%
              </span>
            </div>
            <div>
              <p style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-primary)' }}>
                {done.length} / {todos.length}
              </p>
              <p style={{ fontSize: '11px', color: 'var(--text-tertiary)', marginTop: '1px' }}>
                {todos.length === 0
                  ? 'No tasks yet'
                  : pct === 100
                  ? 'All done!'
                  : `${active.length} remaining`}
              </p>
            </div>
          </div>

          {/* Priority Breakdown Bar */}
          {todos.length > 0 && (
            <div className="card px-4 py-3 space-y-2">
              <p style={{ fontSize: '11px', fontWeight: 500, color: 'var(--text-tertiary)', marginBottom: '6px' }}>
                Breakdown
              </p>
              {(['high', 'medium', 'low'] as const).map(p => {
                const cnt = todos.filter(t => t.priority === p).length;
                if (!cnt) return null;
                const doneCnt = todos.filter(t => t.priority === p && t.is_completed).length;
                const barPct = Math.round((doneCnt / cnt) * 100);
                return (
                  <div key={p}>
                    <div className="flex items-center justify-between mb-1">
                      <span style={{ fontSize: '11px', color: P[p].text, fontWeight: 500 }}>
                        {P[p].label}
                      </span>
                      <span style={{ fontSize: '11px', color: 'var(--text-tertiary)' }}>
                        {doneCnt}/{cnt}
                      </span>
                    </div>
                    <div style={{ height: '3px', background: 'var(--surface-3)', borderRadius: '2px', overflow: 'hidden' }}>
                      <div
                        style={{
                          height: '100%',
                          width: `${barPct}%`,
                          background: P[p].dot,
                          borderRadius: '2px',
                          transition: 'width 300ms ease',
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Quick Daily Note Card */}
          <div className="card px-4 py-3 relative">
            <div className="flex items-center justify-between mb-1.5">
              <p style={{ fontSize: '11px', fontWeight: 500, color: 'var(--text-tertiary)' }}>
                Quick note
              </p>
              {isSavingNote && (
                <span className="text-[10px] text-stone-400 dark:text-zinc-500 flex items-center gap-1">
                  <Loader2 className="w-2.5 h-2.5 animate-spin" /> Saving...
                </span>
              )}
            </div>
            <textarea
              rows={4}
              value={note}
              onChange={e => setNote(e.target.value)}
              placeholder="Jot something down for today…"
              style={{
                width: '100%',
                background: 'transparent',
                border: 'none',
                outline: 'none',
                resize: 'none',
                fontSize: '12px',
                color: 'var(--text-primary)',
                lineHeight: '1.6',
              }}
            />
          </div>
        </div>
      </div>
    </section>
  );
}

function TaskRow({
  todo,
  onToggle,
  onRemove,
}: {
  todo: TodoItem;
  onToggle: () => void;
  onRemove: (id: string) => void;
}) {
  return (
    <div
      className="group card flex items-center gap-3 px-3 py-2.5"
      style={{
        opacity: todo.is_completed ? 0.45 : 1,
        transition: 'opacity 150ms ease',
        borderLeft: `2px solid ${todo.is_completed ? 'var(--border)' : P[todo.priority].dot}`,
      }}
    >
      <button
        type="button"
        onClick={onToggle}
        style={{
          flexShrink: 0,
          width: '16px', height: '16px',
          borderRadius: '50%',
          border: `1.5px solid ${todo.is_completed ? '#4f46e5' : 'var(--border-strong)'}`,
          background: todo.is_completed ? '#4f46e5' : 'transparent',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          cursor: 'pointer',
          transition: 'background 120ms, border-color 120ms',
        }}
      >
        {todo.is_completed && <Check size={9} color="#fff" strokeWidth={3} />}
      </button>

      <span
        className="flex-1 text-sm font-medium"
        style={{
          color: 'var(--text-primary)',
          textDecoration: todo.is_completed ? 'line-through' : 'none',
          fontSize: '13px',
        }}
      >
        {todo.text}
      </span>

      <button
        type="button"
        onClick={() => onRemove(todo.id)}
        className="btn-icon opacity-0 group-hover:opacity-100"
        style={{ color: '#ef4444', padding: '2px', flexShrink: 0, transition: 'opacity 120ms ease' }}
        title="Remove"
      >
        <Trash2 size={13} />
      </button>
    </div>
  );
}