// app/layout.tsx
import './globals.css';
import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import NavigationSidebar from '@/components/NavigationSidebar';
import { ToastProvider } from '@/components/ToastProvider';

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-sans',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'WorkspaceHub — Hackathon Tracker',
  description: 'A personal productivity workspace for students participating in hackathons.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={inter.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{__html: `
          (function() {
            try {
              var saved = localStorage.getItem('wh_theme');
              var preferred = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
              var theme = saved || preferred;
              if (theme === 'dark') {
                document.documentElement.classList.add('dark');
              } else {
                document.documentElement.classList.remove('dark');
              }
            } catch (e) {}
          })();
        `}} />
      </head>
      <body className="antialiased min-h-screen flex flex-col sm:flex-row bg-surface-1 text-text-primary">
        <ToastProvider>
          <NavigationSidebar />
          <div className="flex-1 min-w-0 pb-16 sm:pb-0">
            {children}
          </div>
        </ToastProvider>
      </body>
    </html>
  );
}