// lib/localStorageDB.ts
import { HackathonEvent } from '../types';
import { supabase } from './supabaseClient';

export interface TodoItem {
  id: string;
  text: string;
  is_completed: boolean;
  priority: 'high' | 'medium' | 'low';
  created_at: string;
}

export interface BoardCard {
  id: string;
  title: string;
  description: string;
  status: 'todo' | 'in_progress' | 'review' | 'done';
  priority: 'high' | 'medium' | 'low';
  due_date?: string;
  hackathon_id?: string;
  created_at: string;
}

export interface ActivityLog {
  id: string;
  text: string;
  timestamp: string;
}

const HACKATHONS_KEY = 'wh_hackathons';
const TODOS_KEY = 'wh_todos';
const DAILY_NOTE_KEY = 'wh_daily_note';
const BOARD_CARDS_KEY = 'wh_board_cards';
const ACTIVITY_LOG_KEY = 'wh_activity_log';

// Helper to check if Supabase has custom configuration env variables
const isSupabaseConfigured = (): boolean => {
  if (typeof window === 'undefined') return false;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  return !!url && url !== 'https://placeholder-project.supabase.co';
};

// Safe fallback client-side UUID generator
const generateUUID = (): string => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
};

const getStored = <T>(key: string): T | null => {
  if (typeof window === 'undefined') return null;
  const data = localStorage.getItem(key);
  if (!data) return null;
  try {
    return JSON.parse(data) as T;
  } catch {
    return null;
  }
};

const setStored = <T>(key: string, value: T): void => {
  if (typeof window !== 'undefined') {
    localStorage.setItem(key, JSON.stringify(value));
  }
};

// Initialize DB with empty tables to remove pre-seeded demo data
export const initializeDB = () => {
  if (typeof window === 'undefined') return;

  // Clear demo data once on update
  if (!localStorage.getItem('wh_demo_cleared_v2')) {
    localStorage.removeItem(HACKATHONS_KEY);
    localStorage.removeItem(TODOS_KEY);
    localStorage.removeItem(DAILY_NOTE_KEY);
    localStorage.removeItem(BOARD_CARDS_KEY);
    localStorage.removeItem(ACTIVITY_LOG_KEY);
    localStorage.setItem('wh_demo_cleared_v2', 'true');
  }

  if (!localStorage.getItem(HACKATHONS_KEY)) {
    setStored(HACKATHONS_KEY, []);
  }
  if (!localStorage.getItem(TODOS_KEY)) {
    setStored(TODOS_KEY, []);
  }
  if (!localStorage.getItem(DAILY_NOTE_KEY)) {
    setStored(DAILY_NOTE_KEY, '');
  }
  if (!localStorage.getItem(BOARD_CARDS_KEY)) {
    setStored(BOARD_CARDS_KEY, []);
  }
  if (!localStorage.getItem(ACTIVITY_LOG_KEY)) {
    setStored(ACTIVITY_LOG_KEY, []);
  }
};


// ─── HACKATHONS SERVICE ─────────────────────────────────────────

export const getHackathons = async (): Promise<HackathonEvent[]> => {
  initializeDB();
  if (isSupabaseConfigured()) {
    try {
      const { data, error } = await supabase
        .from('hackathons')
        .select('*')
        .order('created_at', { ascending: false });
      if (!error && data) return data as HackathonEvent[];
      console.warn('Supabase fetch failed, falling back to LocalStorage:', error);
    } catch (err) {
      console.error('Supabase fetch exception:', err);
    }
  }
  return getStored<HackathonEvent[]>(HACKATHONS_KEY) || [];
};

export const saveHackathon = async (event: HackathonEvent): Promise<HackathonEvent> => {
  initializeDB();
  const isEdit = !!event.id;
  const eventId = event.id || generateUUID();
  const createdAt = isEdit ? undefined : new Date().toISOString();

  const dataToSave = {
    ...event,
    id: eventId,
    ...(createdAt ? { created_at: createdAt } : {})
  };

  if (isSupabaseConfigured()) {
    try {
      const { data, error } = await supabase
        .from('hackathons')
        .upsert(dataToSave)
        .select()
        .single();
      if (!error && data) {
        await addActivityLog(isEdit ? `Updated hackathon: ${event.event_name}` : `Tracked new hackathon: ${event.event_name}`);
        return data as HackathonEvent;
      }
      console.warn('Supabase upsert failed, falling back to LocalStorage:', error);
    } catch (err) {
      console.error('Supabase upsert exception:', err);
    }
  }

  // LocalStorage Fallback
  const list = await getHackathons();
  const updatedEvent = { ...dataToSave } as HackathonEvent;
  if (isEdit) {
    const idx = list.findIndex(e => e.id === event.id);
    if (idx !== -1) {
      list[idx] = updatedEvent;
      await addActivityLog(`Updated hackathon: ${event.event_name}`);
    }
  } else {
    list.push(updatedEvent);
    await addActivityLog(`Tracked new hackathon: ${event.event_name}`);
  }
  setStored(HACKATHONS_KEY, list);
  return updatedEvent;
};

export const deleteHackathon = async (id: string): Promise<void> => {
  initializeDB();
  let eventName = 'Unknown Hackathon';

  if (isSupabaseConfigured()) {
    try {
      // Find event name first
      const { data: eventData } = await supabase
        .from('hackathons')
        .select('event_name')
        .eq('id', id)
        .maybeSingle();
      if (eventData) eventName = eventData.event_name;

      const { error } = await supabase
        .from('hackathons')
        .delete()
        .eq('id', id);
      if (!error) {
        await addActivityLog(`Removed hackathon tracking for: ${eventName}`);
        return;
      }
      console.warn('Supabase delete failed, falling back to LocalStorage:', error);
    } catch (err) {
      console.error('Supabase delete exception:', err);
    }
  }

  // LocalStorage Fallback
  const list = await getHackathons();
  const event = list.find(e => e.id === id);
  if (event) eventName = event.event_name;
  const filtered = list.filter(e => e.id !== id);
  setStored(HACKATHONS_KEY, filtered);
  await addActivityLog(`Removed hackathon tracking for: ${eventName}`);

  // Also clear linked board cards
  const cards = await getBoardCards();
  const remainingCards = cards.map(c => c.hackathon_id === id ? { ...c, hackathon_id: undefined } : c);
  setStored(BOARD_CARDS_KEY, remainingCards);
};

export const updateHackathonStatus = async (id: string, status: HackathonEvent['status']): Promise<void> => {
  initializeDB();
  if (isSupabaseConfigured()) {
    try {
      const { data: eventData } = await supabase
        .from('hackathons')
        .select('event_name, status')
        .eq('id', id)
        .maybeSingle();

      const { error } = await supabase
        .from('hackathons')
        .update({ status })
        .eq('id', id);

      if (!error && eventData) {
        await addActivityLog(`Changed status of ${eventData.event_name} from "${eventData.status}" to "${status}"`);
        return;
      }
    } catch (err) {
      console.error(err);
    }
  }

  // LocalStorage Fallback
  const list = await getHackathons();
  const idx = list.findIndex(e => e.id === id);
  if (idx !== -1) {
    const oldStatus = list[idx].status;
    list[idx].status = status;
    setStored(HACKATHONS_KEY, list);
    await addActivityLog(`Changed status of ${list[idx].event_name} from "${oldStatus}" to "${status}"`);
  }
};


// ─── FOCUS BOARD (TODOS) SERVICE ───────────────────────────────

export const getTodos = async (): Promise<TodoItem[]> => {
  initializeDB();
  if (isSupabaseConfigured()) {
    try {
      const { data, error } = await supabase
        .from('todos')
        .select('*')
        .order('created_at', { ascending: false });
      if (!error && data) return data as TodoItem[];
    } catch (err) {
      console.error(err);
    }
  }
  return getStored<TodoItem[]>(TODOS_KEY) || [];
};

export const saveTodo = async (todo: Omit<TodoItem, 'id' | 'created_at'> & { id?: string }): Promise<TodoItem> => {
  initializeDB();
  const isEdit = !!todo.id;
  const todoId = todo.id || 't-' + generateUUID().substring(0, 8);
  const todoCreatedAt = isEdit ? undefined : new Date().toISOString();

  const todoData = {
    id: todoId,
    text: todo.text,
    is_completed: todo.is_completed,
    priority: todo.priority,
    ...(todoCreatedAt ? { created_at: todoCreatedAt } : {})
  };

  if (isSupabaseConfigured()) {
    try {
      const { data, error } = await supabase
        .from('todos')
        .upsert(todoData)
        .select()
        .single();
      if (!error && data) {
        await addActivityLog(`${todo.is_completed ? 'Completed focus task' : 'Reopened focus task'}: ${todo.text}`);
        return data as TodoItem;
      }
    } catch (err) {
      console.error(err);
    }
  }

  // LocalStorage Fallback
  const list = await getTodos();
  let result: TodoItem;
  if (isEdit) {
    const idx = list.findIndex(t => t.id === todo.id);
    if (idx !== -1) {
      const oldCompleted = list[idx].is_completed;
      list[idx] = { ...list[idx], ...todo } as TodoItem;
      result = list[idx];
      if (oldCompleted !== todo.is_completed) {
        await addActivityLog(`${todo.is_completed ? 'Completed focus task' : 'Reopened focus task'}: ${todo.text}`);
      }
    } else {
      throw new Error('Todo item not found');
    }
  } else {
    result = {
      id: todoId,
      text: todo.text,
      is_completed: todo.is_completed,
      priority: todo.priority,
      created_at: todoCreatedAt!
    };
    list.unshift(result);
    await addActivityLog(`Added focus task: ${todo.text}`);
  }
  setStored(TODOS_KEY, list);
  return result;
};

export const deleteTodo = async (id: string): Promise<void> => {
  initializeDB();
  let todoText = 'Focus task';

  if (isSupabaseConfigured()) {
    try {
      const { data: todoData } = await supabase
        .from('todos')
        .select('text')
        .eq('id', id)
        .maybeSingle();
      if (todoData) todoText = todoData.text;

      const { error } = await supabase
        .from('todos')
        .delete()
        .eq('id', id);
      if (!error) {
        await addActivityLog(`Deleted focus task: ${todoText}`);
        return;
      }
    } catch (err) {
      console.error(err);
    }
  }

  // LocalStorage Fallback
  const list = await getTodos();
  const todo = list.find(t => t.id === id);
  if (todo) todoText = todo.text;
  const filtered = list.filter(t => t.id !== id);
  setStored(TODOS_KEY, filtered);
  await addActivityLog(`Deleted focus task: ${todoText}`);
};

export const clearCompletedTodos = async (): Promise<void> => {
  initializeDB();
  if (isSupabaseConfigured()) {
    try {
      const { error } = await supabase
        .from('todos')
        .delete()
        .eq('is_completed', true);
      if (!error) {
        await addActivityLog('Cleared completed tasks from focus board');
        return;
      }
    } catch (err) {
      console.error(err);
    }
  }

  // LocalStorage Fallback
  const list = await getTodos();
  const active = list.filter(t => !t.is_completed);
  const completedCount = list.length - active.length;
  setStored(TODOS_KEY, active);
  if (completedCount > 0) {
    await addActivityLog(`Cleared ${completedCount} completed task(s) from focus board`);
  }
};


// ─── DAILY NOTE SERVICE ─────────────────────────────────────────

export const getDailyNote = async (): Promise<string> => {
  initializeDB();
  if (isSupabaseConfigured()) {
    try {
      const { data, error } = await supabase
        .from('daily_notes')
        .select('note')
        .eq('id', 'default_note')
        .maybeSingle();
      if (!error && data) return data.note || '';
    } catch (err) {
      console.error(err);
    }
  }
  return getStored<string>(DAILY_NOTE_KEY) || '';
};

export const saveDailyNote = async (note: string): Promise<void> => {
  initializeDB();
  if (isSupabaseConfigured()) {
    try {
      await supabase
        .from('daily_notes')
        .upsert({
          id: 'default_note',
          note,
          updated_at: new Date().toISOString()
        });
      return;
    } catch (err) {
      console.error(err);
    }
  }
  setStored(DAILY_NOTE_KEY, note);
};


// ─── KANBAN BOARD CARDS SERVICE ─────────────────────────────────

export const getBoardCards = async (): Promise<BoardCard[]> => {
  initializeDB();
  if (isSupabaseConfigured()) {
    try {
      const { data, error } = await supabase
        .from('kanban_cards')
        .select('*')
        .order('created_at', { ascending: true });
      if (!error && data) return data as BoardCard[];
    } catch (err) {
      console.error(err);
    }
  }
  return getStored<BoardCard[]>(BOARD_CARDS_KEY) || [];
};

export const saveBoardCard = async (card: Omit<BoardCard, 'id' | 'created_at'> & { id?: string }): Promise<BoardCard> => {
  initializeDB();
  const isEdit = !!card.id;
  const cardId = card.id || 'c-' + generateUUID().substring(0, 8);
  const cardCreatedAt = isEdit ? undefined : new Date().toISOString();

  const cardData = {
    id: cardId,
    title: card.title,
    description: card.description || null,
    status: card.status,
    priority: card.priority,
    due_date: card.due_date || null,
    hackathon_id: card.hackathon_id || null,
    ...(cardCreatedAt ? { created_at: cardCreatedAt } : {})
  };

  if (isSupabaseConfigured()) {
    try {
      const { data, error } = await supabase
        .from('kanban_cards')
        .upsert(cardData)
        .select()
        .single();
      if (!error && data) {
        if (isEdit) {
          await addActivityLog(`Updated board card: ${card.title}`);
        } else {
          await addActivityLog(`Created task board card: ${card.title}`);
        }
        return data as BoardCard;
      }
    } catch (err) {
      console.error(err);
    }
  }

  // LocalStorage Fallback
  const list = await getBoardCards();
  let result: BoardCard;
  if (isEdit) {
    const idx = list.findIndex(c => c.id === card.id);
    if (idx !== -1) {
      const oldStatus = list[idx].status;
      list[idx] = { ...list[idx], ...card } as BoardCard;
      result = list[idx];
      if (oldStatus !== card.status) {
        await addActivityLog(`Moved card "${card.title}" to ${card.status.toUpperCase()}`);
      } else {
        await addActivityLog(`Updated board card: ${card.title}`);
      }
    } else {
      throw new Error('Kanban card not found');
    }
  } else {
    result = {
      id: cardId,
      title: card.title,
      description: card.description || '',
      status: card.status,
      priority: card.priority,
      due_date: card.due_date,
      hackathon_id: card.hackathon_id,
      created_at: cardCreatedAt!
    };
    list.push(result);
    await addActivityLog(`Created task board card: ${card.title}`);
  }
  setStored(BOARD_CARDS_KEY, list);
  return result;
};

export const deleteBoardCard = async (id: string): Promise<void> => {
  initializeDB();
  let cardTitle = 'Board Card';

  if (isSupabaseConfigured()) {
    try {
      const { data: cardData } = await supabase
        .from('kanban_cards')
        .select('title')
        .eq('id', id)
        .maybeSingle();
      if (cardData) cardTitle = cardData.title;

      const { error } = await supabase
        .from('kanban_cards')
        .delete()
        .eq('id', id);
      if (!error) {
        await addActivityLog(`Deleted card "${cardTitle}" from task board`);
        return;
      }
    } catch (err) {
      console.error(err);
    }
  }

  // LocalStorage Fallback
  const list = await getBoardCards();
  const card = list.find(c => c.id === id);
  if (card) cardTitle = card.title;
  const filtered = list.filter(c => c.id !== id);
  setStored(BOARD_CARDS_KEY, filtered);
  await addActivityLog(`Deleted card "${cardTitle}" from task board`);
};


// ─── ACTIVITY LOG SERVICE ───────────────────────────────────────

export const getActivityLogs = async (): Promise<ActivityLog[]> => {
  initializeDB();
  if (isSupabaseConfigured()) {
    try {
      const { data, error } = await supabase
        .from('activity_logs')
        .select('*')
        .order('timestamp', { ascending: false })
        .limit(30);
      if (!error && data) return data as ActivityLog[];
    } catch (err) {
      console.error(err);
    }
  }
  return getStored<ActivityLog[]>(ACTIVITY_LOG_KEY) || [];
};

export const addActivityLog = async (text: string): Promise<void> => {
  if (typeof window === 'undefined') return;
  const logId = 'l-' + generateUUID().substring(0, 8);
  const logTimestamp = new Date().toISOString();

  if (isSupabaseConfigured()) {
    try {
      const { error } = await supabase
        .from('activity_logs')
        .insert({
          id: logId,
          text,
          timestamp: logTimestamp
        });
      if (!error) {
        window.dispatchEvent(new CustomEvent('activity_log_updated'));
        return;
      }
    } catch (err) {
      console.error(err);
    }
  }

  // LocalStorage Fallback
  const list = getStored<ActivityLog[]>(ACTIVITY_LOG_KEY) || [];
  const log: ActivityLog = {
    id: logId,
    text,
    timestamp: logTimestamp
  };
  list.unshift(log);
  const trimmed = list.slice(0, 30);
  setStored(ACTIVITY_LOG_KEY, trimmed);

  window.dispatchEvent(new CustomEvent('activity_log_updated'));
};

export const clearActivityLogs = async (): Promise<void> => {
  initializeDB();
  if (isSupabaseConfigured()) {
    try {
      const { error } = await supabase
        .from('activity_logs')
        .delete();
      if (!error) return;
    } catch (err) {
      console.error(err);
    }
  }
  setStored(ACTIVITY_LOG_KEY, []);
};


// ─── NOTIFICATION SETTINGS SERVICE ───────────────────────────────

export interface NotificationSettings {
  muteNativeAlerts: boolean;
  defaultReminderOffset: number;
}

const NOTIFICATION_SETTINGS_KEY = 'wh_notification_settings';

const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  muteNativeAlerts: false,
  defaultReminderOffset: 1
};

export const getNotificationSettings = async (): Promise<NotificationSettings> => {
  initializeDB();
  return getStored<NotificationSettings>(NOTIFICATION_SETTINGS_KEY) || DEFAULT_NOTIFICATION_SETTINGS;
};

export const saveNotificationSettings = async (settings: NotificationSettings): Promise<NotificationSettings> => {
  initializeDB();
  setStored(NOTIFICATION_SETTINGS_KEY, settings);
  await addActivityLog('Updated notification preferences');
  return settings;
};
