// components/EventModal.tsx
'use client';

import React, { useState, useEffect } from 'react';
import { HackathonEvent, CustomDate } from '../types';
import { X, Plus, Trash2, Bell, Star } from 'lucide-react';

interface EventModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (event: HackathonEvent) => void;
  eventToEdit?: HackathonEvent | null;
}

export default function EventModal({ isOpen, onClose, onSave, eventToEdit }: EventModalProps) {
  const initialFormState: HackathonEvent = {
    event_name: '',
    event_mode: 'Online',
    organizer: '',
    registration_deadline: '',
    event_url: '',
    currency: 'USD',
    fee: 0,
    my_notes: '',
    status: 'Needs Research',
    custom_dates: [],
    notify_before_days: 1,
    is_pinned: false,
    prize_details: ''
  };

  const [form, setForm] = useState<HackathonEvent>(initialFormState);
  const [notificationStatus, setNotificationStatus] = useState<string>('Unrequested');

  useEffect(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      setNotificationStatus(Notification.permission);
    }
  }, [isOpen]);

  useEffect(() => {
    if (eventToEdit) {
      setForm({
        ...eventToEdit,
        event_url: eventToEdit.event_url || '',
        currency: eventToEdit.currency || 'USD',
        custom_dates: eventToEdit.custom_dates || [],
        notify_before_days: eventToEdit.notify_before_days ?? 1,
        is_pinned: eventToEdit.is_pinned || false,
        prize_details: eventToEdit.prize_details || ''
      });
    } else {
      setForm(initialFormState);
    }
  }, [eventToEdit, isOpen]);

  const requestNotificationPermission = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      alert('This mobile browser does not support local background alerts.');
      return;
    }
    const permission = await Notification.requestPermission();
    setNotificationStatus(permission);
  };

  const addCustomDate = () => {
    const newMilestone: CustomDate = {
      id: Math.random().toString(36).substring(2, 9),
      label: '',
      date: ''
    };
    setForm(prev => ({
      ...prev,
      custom_dates: [...(prev.custom_dates || []), newMilestone]
    }));
  };

  const updateCustomDate = (index: number, key: 'label' | 'date', value: string) => {
    if (!form.custom_dates) return;
    const updated = [...form.custom_dates];
    updated[index] = { ...updated[index], [key]: value };
    setForm(prev => ({ ...prev, custom_dates: updated }));
  };

  const removeCustomDate = (index: number) => {
    if (!form.custom_dates) return;
    const filtered = form.custom_dates.filter((_, i) => i !== index);
    setForm(prev => ({ ...prev, custom_dates: filtered }));
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/40 backdrop-blur-xs">
      <div className="bg-white border border-stone-200 rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl flex flex-col transition-colors duration-200">
        
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-stone-100">
          <div className="flex items-center gap-3">
            <h2 className="text-sm font-bold text-stone-600 tracking-tight uppercase">
              {eventToEdit ? 'Modify Hackathon Registry' : 'Track New Hackathon'}
            </h2>
            <button
              type="button"
              onClick={() => setForm(prev => ({ ...prev, is_pinned: !prev.is_pinned }))}
              className={`p-1.5 rounded-xl border flex items-center gap-1 text-[11px] font-semibold transition-all cursor-pointer ${
                form.is_pinned 
                  ? 'bg-[#B55A47]/10 text-[#B55A47] border-[#B55A47]/30' 
                  : 'bg-stone-50 text-stone-400 border-stone-200 hover:text-stone-600'
              }`}
            >
              <Star className={`w-3.5 h-3.5 ${form.is_pinned ? 'fill-current' : ''}`} />
              <span>{form.is_pinned ? 'High Priority Active' : 'Set as High Priority'}</span>
            </button>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-xl text-stone-400 hover:bg-stone-50 transition-colors cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Bento Grid Form Body */}
        <form onSubmit={(e) => { e.preventDefault(); onSave(form); }} className="p-5 space-y-4 overflow-y-auto max-h-[75vh]">
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            
            {/* Left Bento: General Registry */}
            <div className="space-y-4 p-4.5 bg-stone-50/50 border border-stone-100 rounded-2xl">
              <span className="block text-[10px] font-mono tracking-wider text-stone-400 uppercase">General Information</span>
              
              <div>
                <label className="block text-[10px] font-semibold text-stone-500 mb-1">Event Name *</label>
                <input
                  type="text" required
                  className="w-full px-3 py-2 bg-white border border-stone-200 rounded-xl text-stone-900 text-xs focus:border-stone-500 outline-none"
                  value={form.event_name}
                  onChange={(e) => setForm({ ...form, event_name: e.target.value })}
                  placeholder="e.g., Apple Swift Challenge"
                />
              </div>

              <div>
                <label className="block text-[10px] font-semibold text-stone-500 mb-1">Host Organizer *</label>
                <input
                  type="text" required
                  className="w-full px-3 py-2 bg-white border border-stone-200 rounded-xl text-stone-900 text-xs focus:border-stone-500 outline-none"
                  value={form.organizer}
                  onChange={(e) => setForm({ ...form, organizer: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-semibold text-stone-500 mb-1">Modality</label>
                  <select
                    className="w-full px-3 py-2 bg-white border border-stone-200 rounded-xl text-stone-900 text-xs outline-none"
                    value={form.event_mode}
                    onChange={(e) => setForm({ ...form, event_mode: e.target.value as any })}
                  >
                    <option value="Online">Online</option>
                    <option value="Offline">Offline</option>
                    <option value="Hybrid">Hybrid</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-semibold text-stone-500 mb-1">Deadline *</label>
                  <input
                    type="date" required
                    className="w-full px-3 py-2 bg-white border border-stone-200 rounded-xl text-stone-900 text-xs focus:border-stone-500 outline-none"
                    value={form.registration_deadline}
                    onChange={(e) => setForm({ ...form, registration_deadline: e.target.value })}
                  />
                </div>
              </div>
            </div>

            {/* Right Bento: Financials & Status */}
            <div className="space-y-4 p-4.5 bg-stone-50/50 border border-stone-100 rounded-2xl flex flex-col justify-between">
              <span className="block text-[10px] font-mono tracking-wider text-stone-400 uppercase">Financials & Status</span>
              
              <div>
                <label className="block text-[10px] font-semibold text-stone-500 mb-1">Website URL Link</label>
                <input
                  type="url"
                  className="w-full px-3 py-2 bg-white border border-stone-200 rounded-xl text-stone-900 text-xs focus:border-stone-500 outline-none"
                  value={form.event_url || ''}
                  onChange={(e) => setForm({ ...form, event_url: e.target.value })}
                  placeholder="https://treehacks.com"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-semibold text-stone-500 mb-1">Currency</label>
                  <select
                    className="w-full px-3 py-2 bg-white border border-stone-200 rounded-xl text-stone-900 text-xs outline-none"
                    value={form.currency || 'USD'}
                    onChange={(e) => setForm({ ...form, currency: e.target.value as 'USD' | 'INR' })}
                  >
                    <option value="USD">USD ($)</option>
                    <option value="INR">INR (₹)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-semibold text-stone-500 mb-1">Entry Fee</label>
                  <input
                    type="number" min="0"
                    className="w-full px-3 py-2 bg-white border border-stone-200 rounded-xl text-stone-900 text-xs focus:border-stone-500 outline-none"
                    value={form.fee}
                    onChange={(e) => setForm({ ...form, fee: parseFloat(e.target.value) || 0 })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-semibold text-stone-500 mb-1">Prize Details</label>
                  <input
                    type="text"
                    className="w-full px-3 py-2 bg-white border border-stone-200 rounded-xl text-stone-900 text-xs focus:border-stone-500 outline-none"
                    value={form.prize_details || ''}
                    onChange={(e) => setForm({ ...form, prize_details: e.target.value })}
                    placeholder="e.g., $10k cash pool"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-semibold text-stone-500 mb-1">Status</label>
                  <select
                    className="w-full px-3 py-2 bg-white border border-stone-200 rounded-xl text-stone-900 text-xs outline-none"
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value as any })}
                  >
                    <option value="Needs Research">Needs Research</option>
                    <option value="To Apply">To Apply</option>
                    <option value="Applied">Applied</option>
                    <option value="Idea Submitted">Idea Submitted</option>
                    <option value="Selected">Selected</option>
                    <option value="Rejected">Rejected</option>
                  </select>
                </div>
              </div>
            </div>

          </div>

          {/* Bottom Bento: Background Alerts Setup Desk */}
          <div className="border border-stone-200 p-4.5 rounded-2xl space-y-2 bg-stone-50/50">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-stone-500 flex items-center gap-1.5">
                <Bell className="w-4 h-4 text-[#B55A47]" /> Mobile Background Alerts
              </span>
              <span className="text-[10px] font-mono text-stone-400 uppercase">Status: {notificationStatus}</span>
            </div>
            
            {notificationStatus !== 'granted' ? (
              <button
                type="button"
                onClick={requestNotificationPermission}
                className="w-full text-center text-xs font-bold py-2.5 bg-stone-900 text-white rounded-xl transition-all cursor-pointer"
              >
                Enable Background Reminders On This Device
              </button>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                <span className="text-[11px] text-stone-500 font-medium">Configure alert triggers:</span>
                <select
                  value={form.notify_before_days}
                  onChange={(e) => setForm({ ...form, notify_before_days: parseInt(e.target.value) })}
                  className="w-full text-xs bg-white text-stone-700 border border-stone-200 rounded-xl py-2 px-3 outline-none"
                >
                  <option value={0}>On the day of deadline</option>
                  <option value={1}>1 day before deadline</option>
                  <option value={2}>2 days before deadline</option>
                  <option value={3}>3 days before deadline</option>
                </select>
              </div>
            )}
          </div>

          {/* Custom Milestones timeline Dates builder */}
          <div className="border border-stone-200 p-4.5 rounded-2xl space-y-3.5 bg-stone-50/50">
            <div className="flex justify-between items-center">
              <span className="block text-xs font-bold text-stone-400 tracking-wide uppercase">
                Custom Milestones & Rounds
              </span>
              <button
                type="button"
                onClick={addCustomDate}
                className="text-xs bg-white text-stone-700 border border-stone-200 py-1.5 px-3 rounded-lg flex items-center gap-1 font-semibold shadow-xs cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-stone-500" /> Add Date
              </button>
            </div>

            <div className="space-y-2 max-h-[160px] overflow-y-auto pr-1">
              {form.custom_dates && form.custom_dates.map((milestone, index) => (
                <div key={milestone.id} className="flex items-center gap-2">
                  <input
                    type="text" required
                    placeholder="Date title (e.g., Idea Submission)"
                    className="flex-1 px-3 py-2 bg-white border border-stone-200 text-stone-900 text-xs rounded-xl focus:border-stone-500 outline-none"
                    value={milestone.label}
                    onChange={(e) => updateCustomDate(index, 'label', e.target.value)}
                  />
                  <input
                    type="date" required
                    className="w-32 px-3 py-2 bg-white border border-stone-200 text-stone-900 text-xs rounded-xl focus:border-stone-500 outline-none"
                    value={milestone.date}
                    onChange={(e) => updateCustomDate(index, 'date', e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => removeCustomDate(index)}
                    className="p-2 text-stone-500 hover:text-rose-600 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
              {(!form.custom_dates || form.custom_dates.length === 0) && (
                <span className="block text-xs text-stone-400 italic">No secondary rounds logged. Click &quot;Add Date&quot; to configure.</span>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-500 mb-1.5">
              Personal Notes
            </label>
            <textarea
              rows={2}
              className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-stone-900 text-sm focus:border-stone-400 outline-none resize-none placeholder:text-stone-450"
              value={form.my_notes || ''}
              onChange={(e) => setForm({ ...form, my_notes: e.target.value })}
              placeholder="Teammates, tech stack guidelines, or links..."
            />
          </div>

          <div className="pt-4 flex items-center justify-end gap-3 border-t border-stone-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-bold text-stone-400 hover:text-stone-650 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-850 text-white text-xs font-bold shadow-md transition-all cursor-pointer"
            >
              Save Record
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}