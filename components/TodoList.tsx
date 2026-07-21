// components/TodoList.tsx
'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Plus, Trash2, Check, CornerDownLeft } from 'lucide-react';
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

// SVG ring for completion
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
  const inputRef = useRef<HTMLInputElement>(null);

  // Load from localStorage
  useEffect(() => {
    try {
      const t = localStorage.getItem('wh_todos');
      const n = localStorage.getItem('wh_daily_note');
      if (t) setTodos(JSON.parse(t));
      if (n) setNote(n);
    } catch {}
  }, []);

  const persist = (next: TodoItem[]) => {
    setTodos(next);
    localStorage.setItem('wh_todos', JSON.stringify(next));
  };

  const saveNote = (v: string) => {
    setNote(v);
    localStorage.setItem('wh_daily_note', v);
  };

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    if (!text) return;
    persist([
      { id: Date.now().toString(36), text, is_completed: false, priority, created_at: new Date().toISOString() },
      ...todos,
    ]);
    setInput('');
    inputRef.current?.focus();
  };

  const toggle = (id: string) =>
    persist(todos.map(t => t.id === id ? { ...t, is_completed: !t.is_completed } : t));

  const remove = (id: string) =>
    persist(todos.filter(t => t.id !== id));

  const clearDone = () =>
    persist(todos.filter(t => !t.is_completed));

  const active = todos.filter(t => !t.is_completed);
  const done   = todos.filter(t => t.is_completed);
  const pct    = todos.length > 0 ? Math.round((done.length / todos.length) * 100) : 0;

  // Group active tasks by priority
  const grouped: Record<TodoItem['priority'], TodoItem[]> = { high: [], medium: [], low: [] };
  active.forEach(t => grouped[t.priority].push(t));

  const today = format(new Date(), 'EEEE, dd MMM');

  return (
    <section style={{ animation: 'slide-up 150ms ease-out' }}>
      {/* ── Section header ── */}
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

      {/* ── Main grid: tasks left, summary right ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">

        {/* ── Left 2 cols: active tasks ── */}
        <div className="lg:col-span-2 space-y-3">

          {/* Quick add */}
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
            {/* Priority pills */}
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

          {/* Active tasks grouped by priority */}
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
            <div
              className="card flex flex-col items-center justify-center py-8 text-center"
            >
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
                    {/* Priority group label */}
                    <div
                      className="flex items-center gap-2 mb-1.5"
                      style={{ paddingLeft: '2px' }}
                    >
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
                          onToggle={toggle}
                          onRemove={remove}
                        />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Completed tasks (collapsed, just listed lightly) */}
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
                    onToggle={toggle}
                    onRemove={remove}
                  />
                ))}
              </div>
            </div>
          )}
        </div>

        {/* ── Right 1 col: summary + quick note ── */}
        <div className="space-y-3">

          {/* Completion ring card */}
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

          {/* Priority breakdown */}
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

          {/* Quick daily note */}
          <div className="card px-4 py-3">
            <p style={{ fontSize: '11px', fontWeight: 500, color: 'var(--text-tertiary)', marginBottom: '6px' }}>
              Quick note
            </p>
            <textarea
              rows={4}
              value={note}
              onChange={e => saveNote(e.target.value)}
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

// ── Reusable task row ──────────────────────────────────────
function TaskRow({
  todo,
  onToggle,
  onRemove,
}: {
  todo: TodoItem;
  onToggle: (id: string) => void;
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
      {/* Check button */}
      <button
        type="button"
        onClick={() => onToggle(todo.id)}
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

      {/* Text */}
      <span
        className="flex-1 text-sm"
        style={{
          color: 'var(--text-primary)',
          textDecoration: todo.is_completed ? 'line-through' : 'none',
          fontSize: '13px',
        }}
      >
        {todo.text}
      </span>

      {/* Delete on hover */}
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
