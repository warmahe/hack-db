// components/NavigationSidebar.tsx
'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutDashboard } from 'lucide-react';

const TrelloIcon = ({ size = 20 }: { size?: number }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.5"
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
    { href: '/', label: 'Workspace', icon: <LayoutDashboard size={20} /> },
    { href: '/board', label: 'Task Board', icon: <TrelloIcon size={20} /> }
  ];

  return (
    <>
      {/* Desktop Collapsible Left Sidebar: hidden below md (768px) */}
      <aside
        className="hidden md:flex flex-col h-screen sticky top-0 shrink-0 border-r z-45 transition-all duration-300 ease-in-out w-[72px] hover:w-[220px] group bg-surface-0 border-zinc-200 dark:border-zinc-800/80 overflow-hidden"
        style={{
          background: 'var(--surface-0)',
          borderColor: 'var(--border)',
        }}
      >
        {/* Brand header */}
        <div className="flex items-center gap-3.5 px-5 h-[58px] border-b shrink-0" style={{ borderColor: 'var(--border)' }}>
          <div
            className="shrink-0"
            style={{
              width: '24px', height: '24px',
              background: 'var(--color-accent)',
              borderRadius: '4px',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}
          >
            <span style={{ color: 'var(--color-accent-text)', fontSize: '12px', fontWeight: 800 }}>W</span>
          </div>
          <span className="opacity-0 group-hover:opacity-100 transition-opacity duration-300 font-bold text-[14.5px] truncate" style={{ color: 'var(--text-primary)', letterSpacing: '-0.015em' }}>
            WorkspaceHub
          </span>
        </div>

        {/* Workspace Switcher Section */}
        <div className="px-3 pt-4 pb-2 shrink-0">
          <label className="label uppercase text-[10px] px-2 tracking-wider opacity-0 group-hover:opacity-100 transition-opacity duration-300 truncate">
            Workspace
          </label>
          <div className="relative mt-1">
            {/* Collapsed view indicator */}
            <div className="w-10 h-8 flex items-center justify-center bg-surface-2 border rounded font-bold text-xs group-hover:hidden mx-auto" style={{ borderColor: 'var(--border)', background: 'var(--surface-2)', color: 'var(--text-secondary)' }}>
              S
            </div>
            {/* Expanded switcher */}
            <div className="hidden group-hover:block">
              <select
                className="select w-full text-xs font-semibold"
                style={{
                  paddingTop: '6px',
                  paddingBottom: '6px',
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
        </div>

        {/* Main Navigation */}
        <nav className="flex-1 px-3 py-3 space-y-1">
          {navItems.map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="flex items-center gap-3.5 px-3 py-2.5 rounded text-[13.5px] font-semibold transition-colors cursor-pointer"
                style={{
                  color: isActive ? 'var(--color-accent)' : 'var(--text-secondary)',
                  background: isActive ? 'var(--surface-2)' : 'transparent',
                }}
              >
                <span className="shrink-0 flex items-center justify-center w-10 sm:w-auto" style={{ color: isActive ? 'var(--color-accent)' : 'var(--text-secondary)' }}>
                  {item.icon}
                </span>
                <span className="opacity-0 group-hover:opacity-100 transition-opacity duration-300 truncate">
                  {item.label}
                </span>
              </Link>
            );
          })}
        </nav>

        {/* Info / Footer Section */}
        <div className="p-4 border-t space-y-3 shrink-0" style={{ borderColor: 'var(--border)' }}>
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-stone-300 dark:bg-zinc-800 flex items-center justify-center text-[12px] font-bold text-stone-700 dark:text-stone-300 shrink-0 mx-auto group-hover:mx-0">
              U
            </div>
            <div className="min-w-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 truncate">
              <p className="text-[12.5px] font-semibold truncate" style={{ color: 'var(--text-primary)' }}>User Profile</p>
              <p className="text-[10px] truncate" style={{ color: 'var(--text-tertiary)' }}>student@hackathon.dev</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Bottom Navigation Bar: visible only on mobile (below md/768px) */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 border-t flex justify-around items-center"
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
              className="flex flex-col items-center justify-center flex-1 py-1 text-[11.5px] font-semibold transition-colors"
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
