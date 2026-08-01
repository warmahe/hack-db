'use client';

import React, { createContext, useContext, useState, useCallback } from 'react';
import { X, CheckCircle, AlertCircle, Info } from 'lucide-react';

export type ToastType = 'success' | 'error' | 'info';

interface Toast {
  id: string;
  message: string;
  type: ToastType;
}

interface ToastContextType {
  showToast: (message: string, type?: ToastType) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
};

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback((message: string, type: ToastType = 'info') => {
    const id = Date.now().toString(36) + Math.random().toString(36).substring(2, 5);
    const newToast: Toast = { id, message, type };
    
    setToasts((prev) => [...prev, newToast]);

    // Automatically remove after 3 seconds
    setTimeout(() => {
      dismissToast(id);
    }, 3000);
  }, [dismissToast]);

  const getIcon = (type: ToastType) => {
    switch (type) {
      case 'success':
        return <CheckCircle size={14} className="text-emerald-500 shrink-0" />;
      case 'error':
        return <AlertCircle size={14} className="text-rose-500 shrink-0" />;
      case 'info':
      default:
        return <Info size={14} className="text-indigo-500 dark:text-violet-400 shrink-0" />;
    }
  };

  const getBorderColor = (type: ToastType) => {
    switch (type) {
      case 'success':
        return '#10b981';
      case 'error':
        return '#ef4444';
      case 'info':
      default:
        return 'var(--color-accent)';
    }
  };

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      
      {/* Toast Portal Container */}
      <div className="fixed top-4 right-4 z-50 flex flex-col gap-2 w-80 pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="pointer-events-auto flex items-center gap-3 px-3 py-2.5 rounded shadow-lg animate-slide-up bg-surface-0 border text-[12px] font-medium"
            style={{
              borderColor: 'var(--border)',
              borderLeftWidth: '3px',
              borderLeftColor: getBorderColor(t.type),
              color: 'var(--text-primary)'
            }}
          >
            {getIcon(t.type)}
            <div className="flex-1 truncate">{t.message}</div>
            <button
              onClick={() => dismissToast(t.id)}
              className="text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 transition-colors p-0.5"
            >
              <X size={12} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
};
