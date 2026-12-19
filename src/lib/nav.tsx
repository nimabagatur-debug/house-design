'use client';
import Link from 'next/link';
import { create } from 'zustand';
import type { ReactNode } from 'react';

/** Preview builds run as one static page (no server routes), so screens switch in memory instead of by URL. */
export const SPA = process.env.NEXT_PUBLIC_SPA === '1';

type Screen = { name: 'home' } | { name: 'editor'; id: string } | { name: 'login' };
export const useNav = create<{ screen: Screen; go: (s: Screen) => void }>((set) => ({ screen: { name: 'home' }, go: (screen) => { set({ screen }); try { window.scrollTo(0, 0); } catch { /* ignore */ } } }));

const pathOf = (s: Screen) => (s.name === 'home' ? '/' : s.name === 'login' ? '/login' : '/editor/' + s.id);

/** Navigate: in-memory for the preview build, real routes otherwise */
export function go(s: Screen, push?: (href: string) => void) {
  if (SPA) useNav.getState().go(s);
  else if (push) push(pathOf(s));
  else window.location.href = pathOf(s);
}

export function NavLink({ to, className, children, ...rest }: { to: Screen; className?: string; children: ReactNode; 'aria-label'?: string; title?: string }) {
  if (SPA) return <a href="#" className={className} onClick={(e) => { e.preventDefault(); go(to); }} {...rest}>{children}</a>;
  return <Link href={pathOf(to)} className={className} {...rest}>{children}</Link>;
}
