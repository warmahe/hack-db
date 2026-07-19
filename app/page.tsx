// app/page.tsx
'use client';

import React, { useEffect } from 'react';
import Dashboard from '@/components/Dashboard';

export default function Home() {
  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js')
        .then((reg) => console.log('Alert service worker registered:', reg.scope))
        .catch((err) => console.error('Service worker registration failed:', err));
    }
  }, []);

  return (
    <main className="min-h-screen bg-transparent transition-colors duration-200">
      <Dashboard />
    </main>
  );
}