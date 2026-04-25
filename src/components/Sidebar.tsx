'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { FlaskConical, StickyNote, Infinity } from 'lucide-react';

const NAV = [
  { href: '/research', icon: FlaskConical, label: 'Research' },
  { href: '/notes', icon: StickyNote, label: 'Notes Board' },
];

export default function Sidebar() {
  const pathname = usePathname();

  return (
    <aside
      className="flex flex-col w-[72px] hover:w-56 transition-all duration-300 overflow-hidden shrink-0 group"
      style={{
        background: 'linear-gradient(180deg, #0a1028 0%, #070918 100%)',
        borderRight: '1px solid rgba(79,142,247,0.1)',
      }}
    >
      {/* Logo */}
      <div className="flex items-center gap-3 px-4 py-5 border-b border-white/5">
        <div
          className="flex items-center justify-center w-9 h-9 rounded-xl shrink-0"
          style={{
            background: 'linear-gradient(135deg, #4f8ef7 0%, #a78bfa 100%)',
            boxShadow: '0 0 16px rgba(79,142,247,0.4)',
          }}
        >
          <Infinity size={18} className="text-white" strokeWidth={2.5} />
        </div>
        <span
          className="font-bold text-sm whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity duration-200"
          style={{
            fontFamily: "'Space Grotesk', sans-serif",
            background: 'linear-gradient(135deg, #4f8ef7, #a78bfa)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            backgroundClip: 'text',
          }}
        >
          Infinite Research
        </span>
      </div>

      {/* Nav */}
      <nav className="flex flex-col gap-1 p-2 flex-1">
        {NAV.map(({ href, icon: Icon, label }) => {
          const active = pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              className="flex items-center gap-3 px-[10px] py-3 rounded-xl transition-all duration-150 group/item"
              style={{
                background: active
                  ? 'linear-gradient(135deg, rgba(79,142,247,0.18) 0%, rgba(167,139,250,0.1) 100%)'
                  : 'transparent',
                border: active
                  ? '1px solid rgba(79,142,247,0.25)'
                  : '1px solid transparent',
              }}
            >
              <Icon
                size={20}
                className="shrink-0 transition-colors duration-150"
                style={{ color: active ? '#4f8ef7' : '#4a5568' }}
              />
              <span
                className="text-sm font-medium whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity duration-200"
                style={{ color: active ? '#93c5fd' : '#64748b' }}
              >
                {label}
              </span>
            </Link>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="p-3 border-t border-white/5">
        <div
          className="flex items-center gap-2 px-2 py-1 opacity-0 group-hover:opacity-100 transition-opacity duration-200"
        >
          <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          <span className="text-xs text-slate-500">AI Active</span>
        </div>
      </div>
    </aside>
  );
}
