// components/NavigationSidebar.tsx
'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutDashboard } from 'lucide-react';

const TrelloIcon = ({ size = 18 }: { size?: number }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className="shrink-0"
  >
    <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
    <rect x="7" y="7" width="3" height="9" fill="currentColor" />
    <rect x="14" y="7" width="3" height="5" fill="currentColor" />
  </svg>
);

export default function NavigationSidebar() {
  const pathname = usePathname();

  const navItems = [
    { href: '/', label: 'Workspace', icon: <LayoutDashboard size={18} /> },
    { href: '/board', label: 'Task Board', icon: <TrelloIcon size={18} /> }
  ];

  return (
    <>
      {/* Desktop Left Sidebar: hidden on mobile, visible from sm (640px) up */}
      <aside
        className="hidden sm:flex flex-col h-screen sticky top-0 shrink-0 border-r"
        style={{
          width: '200px',
          background: 'var(--surface-0)',
          borderColor: 'var(--border)',
        }}
      >
        {/* Brand header */}
        <div className="flex items-center gap-2.5 px-5 h-[52px] border-b" style={{ borderColor: 'var(--border)' }}>
          <div
            style={{
              width: '20px', height: '20px',
              background: 'var(--color-accent)',
              borderRadius: '4px',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}
          >
            <span style={{ color: '#fff', fontSize: '10px', fontWeight: 800 }}>W</span>
          </div>
          <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)', letterSpacing: '-0.015em' }}>
            WorkspaceHub
          </span>
        </div>

        {/* Workspace Switcher */}
        <div className="px-3 pt-4 pb-2">
          <label className="label uppercase text-[9px] px-2 tracking-wider" style={{ color: 'var(--text-tertiary)' }}>
            Workspace
          </label>
          <div className="relative mt-1">
            <select
              className="select w-full text-xs font-semibold"
              style={{
                paddingTop: '5px',
                paddingBottom: '5px',
                background: 'var(--surface-1)',
                borderColor: 'var(--border)'
              }}
              defaultValue="summer-2026"
            >
              <option value="summer-2026">Summer 2026</option>
              <option value="fall-2026">Fall Term 2026</option>
              <option value="side-projects">Side Projects</option>
            </select>
          </div>
        </div>

        {/* Main Navigation */}
        <nav className="flex-1 px-3 py-3 space-y-1">
          {navItems.map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="flex items-center gap-2.5 px-3 py-2 rounded text-xs font-semibold transition-colors cursor-pointer"
                style={{
                  color: isActive ? 'var(--color-accent)' : 'var(--text-secondary)',
                  background: isActive ? 'var(--surface-2)' : 'transparent',
                }}
              >
                <span style={{ color: isActive ? 'var(--color-accent)' : 'var(--text-secondary)' }}>
                  {item.icon}
                </span>
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Info / Footer Section */}
        <div className="p-4 border-t space-y-3" style={{ borderColor: 'var(--border)' }}>
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-full bg-stone-300 dark:bg-zinc-800 flex items-center justify-center text-[10px] font-bold text-stone-700 dark:text-stone-300">
              U
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold truncate" style={{ color: 'var(--text-primary)' }}>User Profile</p>
              <p className="text-[9px] truncate" style={{ color: 'var(--text-tertiary)' }}>student@hackathon.dev</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Bottom Navigation Bar: visible only on mobile (below 640px) */}
      <nav
        className="sm:hidden fixed bottom-0 left-0 right-0 z-40 border-t flex justify-around items-center"
        style={{
          height: '56px',
          background: 'var(--surface-0)',
          borderColor: 'var(--border)',
          paddingBottom: 'safe-area-inset-bottom'
        }}
      >
        {navItems.map((item) => {
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className="flex flex-col items-center justify-center flex-1 py-1 text-[10px] font-semibold transition-colors"
              style={{
                color: isActive ? 'var(--color-accent)' : 'var(--text-secondary)',
              }}
            >
              <span className="mb-0.5" style={{ color: isActive ? 'var(--color-accent)' : 'var(--text-secondary)' }}>
                {item.icon}
              </span>
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
