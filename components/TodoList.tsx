// components/TodoList.tsx
'use client';

import React, { useState, useEffect } from 'react';
import { Plus, Trash2, Check, Circle } from 'lucide-react';

export interface TodoItem {
  id: string;
  text: string;
  is_completed: boolean;
  priority: 'low' | 'medium' | 'high';
  created_at: string;
}

const PRIORITY_CONFIG = {
  low:    { label: 'Low',    color: '#6b7280', dot: '#9ca3af' },
  medium: { label: 'Medium', color: '#d97706', dot: '#f59e0b' },
  high:   { label: 'High',   color: '#dc2626', dot: '#ef4444' },
};

export default function TodoList() {
  const [todos, setTodos] = useState<TodoItem[]>([]);
  const [inputText, setInputText] = useState('');
  const [priority, setPriority] = useState<'low' | 'medium' | 'high'>('medium');

  useEffect(() => {
    try {
      const saved = localStorage.getItem('hackathon_tracker_todos');
      if (saved) setTodos(JSON.parse(saved));
    } catch {
      // ignore
    }
  }, []);

  const persist = (next: TodoItem[]) => {
    setTodos(next);
    localStorage.setItem('hackathon_tracker_todos', JSON.stringify(next));
  };

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const text = inputText.trim();
    if (!text) return;
    persist([
      {
        id: Date.now().toString(36),
        text,
        is_completed: false,
        priority,
        created_at: new Date().toISOString(),
      },
      ...todos,
    ]);
    setInputText('');
    setPriority('medium');
  };

  const toggle = (id: string) =>
    persist(todos.map(t => t.id === id ? { ...t, is_completed: !t.is_completed } : t));

  const remove = (id: string) =>
    persist(todos.filter(t => t.id !== id));

  const clearDone = () =>
    persist(todos.filter(t => !t.is_completed));

  const done = todos.filter(t => t.is_completed).length;
  const total = todos.length;
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;

  const sorted = [...todos].sort((a, b) => {
    // incomplete first, then by priority
    if (a.is_completed !== b.is_completed) return a.is_completed ? 1 : -1;
    const order = { high: 0, medium: 1, low: 2 };
    return order[a.priority] - order[b.priority];
  });

  return (
    <div className="card flex flex-col h-full" style={{ borderRadius: '8px' }}>
      {/* Header */}
      <div className="px-4 py-3" style={{ borderBottom: '1px solid var(--border)' }}>
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
              Today's Focus
            </h3>
            {total > 0 && (
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-tertiary)' }}>
                {done} of {total} completed
              </p>
            )}
          </div>
          {done > 0 && (
            <button
              onClick={clearDone}
              className="btn-ghost"
              style={{ fontSize: '12px', padding: '4px 8px' }}
            >
              Clear done
            </button>
          )}
        </div>

        {/* Progress bar */}
        {total > 0 && (
          <div
            className="mt-2.5 w-full rounded-full overflow-hidden"
            style={{ height: '2px', background: 'var(--surface-3)' }}
          >
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{ width: `${pct}%`, background: pct === 100 ? '#10b981' : '#4f46e5' }}
            />
          </div>
        )}
      </div>

      {/* Add form */}
      <form onSubmit={add} className="px-4 py-3" style={{ borderBottom: '1px solid var(--border)' }}>
        <input
          type="text"
          className="input"
          placeholder="Add a task…"
          value={inputText}
          onChange={e => setInputText(e.target.value)}
        />
        <div className="flex items-center justify-between mt-2">
          {/* Priority picker */}
          <div className="flex items-center gap-1">
            {(['low', 'medium', 'high'] as const).map(p => {
              const cfg = PRIORITY_CONFIG[p];
              const isActive = priority === p;
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPriority(p)}
                  className="btn-ghost"
                  style={{
                    fontSize: '11px',
                    padding: '3px 8px',
                    color: isActive ? cfg.color : 'var(--text-tertiary)',
                    fontWeight: isActive ? 600 : 400,
                    background: isActive ? 'var(--surface-2)' : 'transparent',
                  }}
                >
                  <span
                    style={{
                      display: 'inline-block',
                      width: '6px',
                      height: '6px',
                      borderRadius: '50%',
                      background: isActive ? cfg.dot : 'var(--surface-3)',
                      marginRight: '5px',
                    }}
                  />
                  {cfg.label}
                </button>
              );
            })}
          </div>
          <button type="submit" className="btn-primary" style={{ padding: '5px 12px', fontSize: '12px' }}>
            <Plus size={13} />
            Add
          </button>
        </div>
      </form>

      {/* Task list */}
      <div className="flex-1 overflow-y-auto py-1" style={{ maxHeight: '340px' }}>
        {sorted.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 px-4 text-center">
            <p className="text-sm" style={{ color: 'var(--text-tertiary)' }}>No tasks yet</p>
            <p className="text-xs mt-1" style={{ color: 'var(--text-tertiary)' }}>Add something to stay focused today</p>
          </div>
        ) : (
          sorted.map(todo => {
            const cfg = PRIORITY_CONFIG[todo.priority];
            return (
              <div
                key={todo.id}
                className="group flex items-center gap-3 px-4 py-2.5"
                style={{
                  opacity: todo.is_completed ? 0.5 : 1,
                  transition: 'opacity 150ms ease',
                }}
              >
                {/* Checkbox */}
                <button
                  type="button"
                  onClick={() => toggle(todo.id)}
                  className="shrink-0 transition-colors duration-150"
                  style={{ color: todo.is_completed ? '#4f46e5' : 'var(--text-tertiary)' }}
                >
                  {todo.is_completed
                    ? <Check size={15} strokeWidth={2.5} />
                    : <Circle size={15} strokeWidth={1.5} />
                  }
                </button>

                {/* Text */}
                <div className="flex-1 min-w-0">
                  <p
                    className="text-sm truncate"
                    style={{
                      color: 'var(--text-primary)',
                      textDecoration: todo.is_completed ? 'line-through' : 'none',
                    }}
                  >
                    {todo.text}
                  </p>
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      fontSize: '11px',
                      color: cfg.color,
                      marginTop: '1px',
                    }}
                  >
                    <span
                      style={{
                        width: '5px',
                        height: '5px',
                        borderRadius: '50%',
                        background: cfg.dot,
                        display: 'inline-block',
                      }}
                    />
                    {cfg.label}
                  </span>
                </div>

                {/* Delete — shown on hover */}
                <button
                  type="button"
                  onClick={() => remove(todo.id)}
                  className="btn-icon opacity-0 group-hover:opacity-100 transition-opacity duration-150 shrink-0"
                  style={{ color: '#ef4444', padding: '4px' }}
                  title="Remove"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
