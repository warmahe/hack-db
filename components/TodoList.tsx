// components/TodoList.tsx
'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  getTodos,
  saveTodo,
  deleteTodo,
  clearCompletedTodos,
  getDailyNote,
  saveDailyNote,
  TodoItem
} from '../lib/localStorageDB';
import { Plus, Trash2, Check, CornerDownLeft, Loader2 } from 'lucide-react';
import { format } from 'date-fns';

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
    <svg width="40" height="40" viewBox="0 0 44 44" style={{ transform: 'rotate(-90deg)' }}>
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

  // Fetch initial data from local storage DB
  useEffect(() => {
    async function loadData() {
      setIsLoading(true);
      try {
        const todosData = await getTodos();
        setTodos(todosData);

        const noteData = await getDailyNote();
        setNote(noteData);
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
        await saveDailyNote(note);
      } catch (err) {
        console.error('Failed to save daily note:', err);
      } finally {
        setIsSavingNote(false);
      }
    }, 800); // 800ms debounce interval

    return () => clearTimeout(delayDebounceFn);
  }, [note]);

  // Insert a task
  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    if (!text) return;

    try {
      const data = await saveTodo({
        text,
        is_completed: false,
        priority
      });
      setTodos(prev => [data, ...prev]);
      setInput('');
      inputRef.current?.focus();
      // Dispatch custom event to notify main dashboard of updates
      window.dispatchEvent(new CustomEvent('activity_log_updated'));
    } catch (err) {
      console.error('Error adding task:', err);
    }
  };

  // Toggle completion
  const toggle = async (id: string, currentStatus: boolean) => {
    try {
      const item = todos.find(t => t.id === id);
      if (!item) return;

      await saveTodo({
        id,
        text: item.text,
        priority: item.priority,
        is_completed: !currentStatus
      });

      setTodos(prev => prev.map(t => t.id === id ? { ...t, is_completed: !currentStatus } : t));
      window.dispatchEvent(new CustomEvent('activity_log_updated'));
    } catch (err) {
      console.error('Error updating task status:', err);
    }
  };

  // Remove a task
  const remove = async (id: string) => {
    try {
      await deleteTodo(id);
      setTodos(prev => prev.filter(t => t.id !== id));
      window.dispatchEvent(new CustomEvent('activity_log_updated'));
    } catch (err) {
      console.error('Error deleting task:', err);
    }
  };

  // Clear completed tasks
  const clearDone = async () => {
    try {
      await clearCompletedTodos();
      setTodos(prev => prev.filter(t => !t.is_completed));
      window.dispatchEvent(new CustomEvent('activity_log_updated'));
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
      <div className="flex flex-col items-center justify-center py-6 gap-2">
        <Loader2 className="w-4 h-4 animate-spin text-[#4f46e5]" />
        <span className="text-[10px] text-stone-400 dark:text-zinc-500 font-mono">Syncing focus board...</span>
      </div>
    );
  }

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between border-b pb-2" style={{ borderColor: 'var(--border)' }}>
        <div>
          <h2 style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }} className="uppercase tracking-wider">
            Focus Board
          </h2>
          <p style={{ fontSize: '11px', color: 'var(--text-tertiary)', marginTop: '1px' }}>
            {today}
          </p>
        </div>
        {done.length > 0 && (
          <button
            onClick={clearDone}
            className="btn-ghost"
            style={{ fontSize: '11px', padding: '2px 6px' }}
          >
            Clear completed
          </button>
        )}
      </div>

      <div className="space-y-3">
        {/* Quick Add Form */}
        <form
          onSubmit={add}
          className="card flex items-center gap-2 px-2.5 py-1.5"
          style={{ borderStyle: 'dashed' }}
        >
          <Plus size={13} style={{ color: 'var(--text-tertiary)', flexShrink: 0 }} />
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={e => setInput(e.target.value)}
            placeholder="Add focus task..."
            style={{
              flex: 1,
              background: 'transparent',
              border: 'none',
              outline: 'none',
              fontSize: '12px',
              color: 'var(--text-primary)',
            }}
          />
          <div className="flex items-center gap-1 shrink-0">
            {(['high', 'medium', 'low'] as const).map(p => (
              <button
                key={p}
                type="button"
                onClick={() => setPriority(p)}
                title={`Priority: ${P[p].label}`}
                style={{
                  width: '7px', height: '7px',
                  borderRadius: '50%',
                  background: P[p].dot,
                  opacity: priority === p ? 1 : 0.3,
                  border: priority === p ? `1.5px solid ${P[p].dot}` : 'none',
                  transition: 'opacity 120ms',
                  cursor: 'pointer',
                  padding: 0,
                }}
              />
            ))}
          </div>
          <button
            type="submit"
            className="btn-icon shrink-0 p-1"
            style={{ color: input.trim() ? '#4f46e5' : 'var(--text-tertiary)' }}
          >
            <CornerDownLeft size={12} />
          </button>
        </form>

        {active.length === 0 && todos.length === 0 ? (
          <div
            className="card flex flex-col items-center justify-center py-6 text-center"
            style={{ borderStyle: 'dashed' }}
          >
            <p style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
              Nothing to focus on yet.
            </p>
            <p style={{ fontSize: '10px', color: 'var(--text-tertiary)', marginTop: '2px' }}>
              Add items to check off today.
            </p>
          </div>
        ) : active.length === 0 ? (
          <div className="card flex flex-col items-center justify-center py-5 text-center">
            <Check size={16} style={{ color: '#10b981', marginBottom: '4px' }} strokeWidth={2.5} />
            <p style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-primary)' }}>
              Focus complete
            </p>
            <p style={{ fontSize: '10px', color: 'var(--text-tertiary)', marginTop: '2px' }}>
              All items checked off!
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {(['high', 'medium', 'low'] as const).map(p => {
              const items = grouped[p];
              if (!items.length) return null;
              return (
                <div key={p} className="space-y-1">
                  <div className="flex items-center gap-1.5 px-1">
                    <span
                      style={{
                        width: '5px', height: '5px',
                        borderRadius: '50%',
                        background: P[p].dot,
                        display: 'inline-block',
                      }}
                    />
                    <span style={{ fontSize: '10px', fontWeight: 600, color: P[p].text }}>
                      {P[p].label} Priority
                    </span>
                    <span style={{ fontSize: '10px', color: 'var(--text-tertiary)' }}>
                      ({items.length})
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
          <div className="pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
            <p style={{ fontSize: '10px', color: 'var(--text-tertiary)', marginBottom: '4px', paddingLeft: '4px' }}>
              Completed ({done.length})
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

        {/* Completion Ring Card */}
        <div className="card p-2.5 flex items-center justify-between gap-3 bg-surface-1">
          <div className="flex items-center gap-3">
            <div className="relative shrink-0 flex items-center justify-center" style={{ width: '40px', height: '40px' }}>
              <Ring pct={pct} />
              <span
                className="absolute text-[9px] font-semibold"
                style={{ color: 'var(--text-primary)' }}
              >
                {pct}%
              </span>
            </div>
            <div>
              <p style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-primary)' }}>
                {done.length} of {todos.length} Complete
              </p>
              <p style={{ fontSize: '10px', color: 'var(--text-tertiary)' }}>
                {todos.length === 0
                  ? 'No tasks active'
                  : pct === 100
                  ? 'All goals achieved!'
                  : `${active.length} focus items left`}
              </p>
            </div>
          </div>
        </div>

        {/* Quick Daily Note Card */}
        <div className="card px-3 py-2 space-y-1.5">
          <div className="flex items-center justify-between">
            <p style={{ fontSize: '10px', fontWeight: 600, color: 'var(--text-tertiary)' }} className="uppercase tracking-wider">
              Scratchpad Note
            </p>
            {isSavingNote && (
              <span className="text-[9px] text-stone-400 dark:text-zinc-500 flex items-center gap-0.5 font-mono">
                <Loader2 className="w-2 h-2 animate-spin" /> Saving...
              </span>
            )}
          </div>
          <textarea
            rows={3}
            value={note}
            onChange={e => setNote(e.target.value)}
            placeholder="Jot down notes or ideas for today..."
            style={{
              width: '100%',
              background: 'transparent',
              border: 'none',
              outline: 'none',
              resize: 'none',
              fontSize: '11px',
              color: 'var(--text-primary)',
              lineHeight: '1.5',
            }}
          />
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
      className="group card flex items-center gap-2.5 px-2.5 py-1.5"
      style={{
        opacity: todo.is_completed ? 0.5 : 1,
        borderLeft: `2px solid ${todo.is_completed ? 'var(--border)' : P[todo.priority].dot}`,
      }}
    >
      <button
        type="button"
        onClick={onToggle}
        style={{
          flexShrink: 0,
          width: '14px', height: '14px',
          borderRadius: '50%',
          border: `1.5px solid ${todo.is_completed ? '#4f46e5' : 'var(--border-strong)'}`,
          background: todo.is_completed ? '#4f46e5' : 'transparent',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          cursor: 'pointer',
        }}
      >
        {todo.is_completed && <Check size={8} color="#fff" strokeWidth={3} />}
      </button>

      <span
        className="flex-1 text-xs truncate"
        style={{
          color: 'var(--text-primary)',
          textDecoration: todo.is_completed ? 'line-through' : 'none',
        }}
      >
        {todo.text}
      </span>

      <button
        type="button"
        onClick={() => onRemove(todo.id)}
        className="btn-icon opacity-0 group-hover:opacity-100 p-0.5 text-red-500"
        title="Remove"
      >
        <Trash2 size={11} />
      </button>
    </div>
  );
}