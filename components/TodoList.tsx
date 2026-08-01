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
import { Plus, Trash2, Check, CornerDownLeft, Loader2, Play, Pause, RotateCcw } from 'lucide-react';
import { format } from 'date-fns';

const P = {
  high:   { label: 'High',   dot: '#ef4444', text: '#ef4444', bg: 'rgba(239, 68, 68, 0.08)' },
  medium: { label: 'Medium', dot: '#f59e0b', text: '#f59e0b', bg: 'rgba(245, 158, 11, 0.08)' },
  low:    { label: 'Low',    dot: '#3b82f6', text: '#3b82f6', bg: 'rgba(59, 130, 246, 0.08)' },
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
        stroke="var(--text-primary)"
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

  // ── Pomodoro Timer States ──
  const [pomoSeconds, setPomoSeconds] = useState(1500); // 25 mins
  const [pomoRunning, setPomoRunning] = useState(false);
  const [pomoMode, setPomoMode] = useState<'work' | 'break'>('work');
  const totalPomoDuration = pomoMode === 'work' ? 1500 : 300;

  // ── Fetch initial data from local storage DB ──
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

  // ── Pomodoro Timer Ticker ──
  useEffect(() => {
    let interval: NodeJS.Timeout | null = null;
    if (pomoRunning) {
      interval = setInterval(() => {
        setPomoSeconds(prev => {
          if (prev <= 1) {
            setPomoRunning(false);
            // play sound notification
            try {
              const audioCtx = new window.AudioContext();
              const osc = audioCtx.createOscillator();
              const gainNode = audioCtx.createGain();
              osc.connect(gainNode);
              gainNode.connect(audioCtx.destination);
              osc.type = 'sine';
              osc.frequency.setValueAtTime(520, audioCtx.currentTime); // 520Hz tone
              gainNode.gain.setValueAtTime(0.3, audioCtx.currentTime);
              osc.start();
              osc.stop(audioCtx.currentTime + 0.3); // beep for 0.3s
            } catch {}

            alert(pomoMode === 'work' ? 'Pomodoro finished! Take a break.' : 'Break finished! Back to work.');
            const nextMode = pomoMode === 'work' ? 'break' : 'work';
            setPomoMode(nextMode);
            return nextMode === 'work' ? 1500 : 300;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [pomoRunning, pomoMode]);

  // ── Debounced auto-save effect for Daily Notes ──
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
    }, 800);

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

  // Delete a task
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

  // ── Priority Heatmap Percentages ──
  const maxPriorityCount = Math.max(1, grouped.high.length, grouped.medium.length, grouped.low.length);
  const highHeatPercent = (grouped.high.length / maxPriorityCount) * 100;
  const mediumHeatPercent = (grouped.medium.length / maxPriorityCount) * 100;
  const lowHeatPercent = (grouped.low.length / maxPriorityCount) * 100;

  const today = format(new Date(), 'EEEE, dd MMM');

  const formatTimer = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const resetPomo = () => {
    setPomoRunning(false);
    setPomoSeconds(pomoMode === 'work' ? 1500 : 300);
  };

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-6 gap-2">
        <Loader2 className="w-4 h-4 animate-spin text-zinc-900 dark:text-zinc-50" />
        <span className="text-[10px] text-stone-400 dark:text-zinc-500 font-mono">Syncing focus board...</span>
      </div>
    );
  }

  return (
    <section className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between border-b pb-2" style={{ borderColor: 'var(--border)' }}>
        <div>
          <h2 style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)' }} className="uppercase tracking-wider">
            Focus Command Board
          </h2>
          <p style={{ fontSize: '11px', color: 'var(--text-tertiary)', marginTop: '1px' }}>
            {today}
          </p>
        </div>
        {done.length > 0 && (
          <button
            onClick={clearDone}
            className="btn-ghost text-xs"
            style={{ padding: '4px 8px' }}
          >
            Clear Done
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
            placeholder="Add task to study deck..."
            style={{
              flex: 1,
              background: 'transparent',
              border: 'none',
              outline: 'none',
              fontSize: '13px',
              color: 'var(--text-primary)',
            }}
          />
          <div className="flex items-center gap-1.5 shrink-0">
            {(['high', 'medium', 'low'] as const).map(p => (
              <button
                key={p}
                type="button"
                onClick={() => setPriority(p)}
                title={`Priority: ${P[p].label}`}
                style={{
                  width: '8px', height: '8px',
                  borderRadius: '50%',
                  background: P[p].dot,
                  opacity: priority === p ? 1 : 0.25,
                }}
              />
            ))}
          </div>
          <button
            type="submit"
            className="btn-icon shrink-0 p-1"
            style={{ color: input.trim() ? 'var(--text-primary)' : 'var(--text-tertiary)' }}
          >
            <CornerDownLeft size={12} />
          </button>
        </form>

        {/* Priority Heatmap Bar Widget */}
        <div className="card p-3 space-y-1.5">
          <p className="text-[10px] font-bold text-zinc-400 dark:text-zinc-500 uppercase tracking-wider">
            Urgency Density Heatmap
          </p>
          <div className="flex items-end gap-2.5 h-12 pt-1">
            <div className="flex-1 flex flex-col items-center">
              <div className="w-full bg-red-500 rounded-t transition-all duration-300" style={{ height: `${highHeatPercent}%` }} />
              <span className="text-[9px] mt-1 font-bold text-zinc-400">{grouped.high.length} High</span>
            </div>
            <div className="flex-1 flex flex-col items-center">
              <div className="w-full bg-amber-500 rounded-t transition-all duration-300" style={{ height: `${mediumHeatPercent}%` }} />
              <span className="text-[9px] mt-1 font-bold text-zinc-400">{grouped.medium.length} Med</span>
            </div>
            <div className="flex-1 flex flex-col items-center">
              <div className="w-full bg-blue-500 rounded-t transition-all duration-300" style={{ height: `${lowHeatPercent}%` }} />
              <span className="text-[9px] mt-1 font-bold text-zinc-400">{grouped.low.length} Low</span>
            </div>
          </div>
        </div>

        {/* Todos list */}
        {active.length === 0 && todos.length === 0 ? (
          <div
            className="card flex flex-col items-center justify-center py-6 text-center"
            style={{ borderStyle: 'dashed' }}
          >
            <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)' }}>
              Nothing to focus on yet.
            </p>
            <p style={{ fontSize: '11.5px', color: 'var(--text-tertiary)', marginTop: '2px' }}>
              Add items to check off today.
            </p>
          </div>
        ) : active.length === 0 ? (
          <div className="card flex flex-col items-center justify-center py-5 text-center bg-surface-1">
            <Check size={16} style={{ color: 'var(--text-primary)', marginBottom: '4px' }} strokeWidth={3} />
            <p style={{ fontSize: '13.5px', fontWeight: 650, color: 'var(--text-primary)' }}>
              Focus complete
            </p>
            <p style={{ fontSize: '11.5px', color: 'var(--text-tertiary)', marginTop: '2px' }}>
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
                    <span style={{ fontSize: '11px', fontWeight: 600, color: P[p].text }}>
                      {P[p].label} Priority
                    </span>
                    <span style={{ fontSize: '11px', color: 'var(--text-tertiary)' }}>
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
            <p style={{ fontSize: '11px', color: 'var(--text-tertiary)', marginBottom: '4px', paddingLeft: '4px' }}>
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

        {/* Completion progress bar block */}
        <div className="card p-2.5 flex items-center justify-between gap-3 bg-surface-1">
          <div className="flex items-center gap-3">
            <div className="relative shrink-0 flex items-center justify-center" style={{ width: '40px', height: '40px' }}>
              <Ring pct={pct} />
              <span
                className="absolute text-[10px] font-bold"
                style={{ color: 'var(--text-primary)' }}
              >
                {pct}%
              </span>
            </div>
            <div>
              <p style={{ fontSize: '13.5px', fontWeight: 700, color: 'var(--text-primary)' }}>
                {done.length} of {todos.length} Done
              </p>
              <p style={{ fontSize: '11px', color: 'var(--text-tertiary)' }}>
                {todos.length === 0
                  ? 'No active tasks'
                  : pct === 100
                  ? 'All goals achieved!'
                  : `${active.length} focus items left`}
              </p>
            </div>
          </div>
        </div>

        {/* ── Pomodoro Timer Integration Widget ── */}
        <div className="card p-3.5 space-y-3 bg-surface-0 border">
          <div className="flex items-center justify-between">
            <p className="text-[10px] font-bold text-zinc-400 dark:text-zinc-500 uppercase tracking-wider">
              Pomodoro Focus Session
            </p>
            <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-zinc-100 dark:bg-zinc-800 text-zinc-950 dark:text-zinc-50">
              {pomoMode === 'work' ? 'STUDY MODE' : 'BREAK MODE'}
            </span>
          </div>

          <div className="flex items-center justify-between gap-4">
            {/* Circular Timer Ring Layout */}
            <div className="flex items-center gap-3">
              <div className="relative flex items-center justify-center" style={{ width: '44px', height: '44px' }}>
                <svg width="44" height="44" viewBox="0 0 44 44" style={{ transform: 'rotate(-90deg)' }}>
                  <circle cx="22" cy="22" r="19" fill="none" stroke="var(--surface-3)" strokeWidth="3" />
                  <circle
                    cx="22" cy="22" r="19"
                    fill="none"
                    stroke="var(--text-primary)"
                    strokeWidth="3"
                    strokeDasharray={`${(pomoSeconds / totalPomoDuration) * 2 * Math.PI * 19} ${2 * Math.PI * 19}`}
                    strokeLinecap="round"
                  />
                </svg>
                <span className="absolute text-[12px] font-mono font-bold text-primary">
                  {formatTimer(pomoSeconds)}
                </span>
              </div>

              <div>
                <p className="text-[13px] font-bold text-primary">Focus Session</p>
                <p className="text-[10.5px] text-zinc-400">
                  {pomoMode === 'work' ? 'Stay focused for 25m' : 'Rest and recharge for 5m'}
                </p>
              </div>
            </div>

            {/* Timer Controls */}
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setPomoRunning(!pomoRunning)}
                className="btn-icon p-1.5 hover:bg-surface-2 rounded-md border"
                style={{ borderColor: 'var(--border)' }}
                title={pomoRunning ? 'Pause' : 'Start'}
              >
                {pomoRunning ? <Pause size={13} className="text-zinc-900 dark:text-zinc-50" /> : <Play size={13} className="text-zinc-900 dark:text-zinc-50" />}
              </button>
              <button
                onClick={resetPomo}
                className="btn-icon p-1.5 hover:bg-surface-2 rounded-md border"
                style={{ borderColor: 'var(--border)' }}
                title="Reset timer"
              >
                <RotateCcw size={13} />
              </button>
            </div>
          </div>
        </div>

        {/* Scratchpad Daily Note */}
        <div className="card px-3 py-2 space-y-1.5">
          <div className="flex items-center justify-between">
            <p style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-tertiary)' }} className="uppercase tracking-wider">
              Scratchpad Note
            </p>
            {isSavingNote && (
              <span className="text-[10px] text-stone-400 dark:text-zinc-500 flex items-center gap-0.5 font-mono">
                <Loader2 className="w-2.5 h-2.5 animate-spin" /> Saving...
              </span>
            )}
          </div>
          <textarea
            rows={3}
            value={note}
            onChange={e => setNote(e.target.value)}
            placeholder="Jot down notes or quick coordinates..."
            style={{
              width: '100%',
              background: 'transparent',
              border: 'none',
              outline: 'none',
              resize: 'none',
              fontSize: '13px',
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
      className="group card flex items-center gap-2.5 px-2.5 py-2 bg-surface-0 border border-zinc-200 dark:border-zinc-800/80"
      style={{
        opacity: todo.is_completed ? 0.45 : 1,
        borderLeft: `2.5px solid ${todo.is_completed ? 'var(--border)' : P[todo.priority].dot}`,
      }}
    >
      <button
        type="button"
        onClick={onToggle}
        style={{
          flexShrink: 0,
          width: '16px', height: '16px',
          borderRadius: '50%',
          border: `1.5px solid ${todo.is_completed ? 'var(--color-accent)' : 'var(--border-strong)'}`,
          background: todo.is_completed ? 'var(--color-accent)' : 'transparent',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          cursor: 'pointer',
        }}
      >
        {todo.is_completed && <Check size={10} color="var(--color-accent-text)" strokeWidth={3.5} />}
      </button>

      <span
        className="flex-1 text-[13.5px] truncate"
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
        className="btn-icon opacity-100 sm:opacity-0 group-hover:opacity-100 p-0.5 text-red-500 hover:text-red-650"
        title="Remove"
      >
        <Trash2 size={12} />
      </button>
    </div>
  );
}