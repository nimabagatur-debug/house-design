'use client';
import { useRef } from 'react';
import { create } from 'zustand';
import type { Floor, Item, Lang, Opening, Project, Room, Sel, Tool, View, Wall } from '@/lib/types';
import { setLang as setI18nLang } from '@/lib/i18n';
import { saveProject } from '@/lib/storage';

export interface Placing { type: string; rot: number; x: number; y: number }
type SaveState = 'idle' | 'saving' | 'saved' | 'local' | 'error';

interface EditorState {
  project: Project | null;
  rev: number;
  sel: Sel | null;
  tool: Tool;
  view: View;
  placing: Placing | null;
  past: string[];
  future: string[];
  lang: Lang;
  theme: 'light' | 'dark';
  save: SaveState;
  toast: { msg: string; id: number; ms: number } | null;
  leftOpen: boolean;
  rightOpen: boolean;
  load: (p: Project) => void;
  /** Change the project. record=false for live drag updates (call begin() first). */
  mutate: (fn: (p: Project, f: Floor) => void, record?: boolean) => void;
  begin: () => void;
  end: (changed: boolean) => void;
  undo: () => void;
  redo: () => void;
  setSel: (s: Sel | null) => void;
  setTool: (t: Tool) => void;
  setView: (v: View) => void;
  setPlacing: (p: Placing | null) => void;
  setLang: (l: Lang) => void;
  setTheme: (t: 'light' | 'dark') => void;
  showToast: (msg: string, ms?: number) => void;
  setPanels: (o: { leftOpen?: boolean; rightOpen?: boolean }) => void;
}

let saveTimer: ReturnType<typeof setTimeout> | undefined;

export const useEditor = create<EditorState>((set, get) => {
  const scheduleSave = () => {
    clearTimeout(saveTimer);
    set({ save: 'saving' });
    saveTimer = setTimeout(async () => {
      const p = get().project; if (!p) return;
      try { const where = await saveProject(p); set({ save: where === 'cloud' ? 'saved' : 'local' }); }
      catch (e) { console.error(e); set({ save: 'error' }); }
    }, 700);
  };
  const snap = () => JSON.stringify(get().project);
  const checkSel = () => { const { sel, project } = get(); if (sel && project && !findSel(project, sel)) set({ sel: null }); };
  return {
    project: null, rev: 0, sel: null, tool: 'select', view: 'plan', placing: null, past: [], future: [],
    lang: 'mn', theme: 'light', save: 'idle', toast: null, leftOpen: false, rightOpen: false,
    load: (p) => set({ project: p, rev: get().rev + 1, past: [], future: [], sel: null, placing: null, tool: 'select', save: 'idle' }),
    mutate: (fn, record = true) => {
      const p = get().project; if (!p) return;
      if (record) set({ past: [...get().past.slice(-99), snap()], future: [] });
      fn(p, p.floors[p.cur]);
      set({ rev: get().rev + 1 });
      checkSel();
      if (record) scheduleSave();
    },
    begin: () => { if (get().project) set({ past: [...get().past.slice(-99), snap()], future: [] }); },
    end: (changed) => { if (!changed) { set({ past: get().past.slice(0, -1) }); return; } set({ rev: get().rev + 1 }); scheduleSave(); },
    undo: () => {
      const { past, project } = get(); if (!past.length || !project) return;
      const prev = JSON.parse(past[past.length - 1]) as Project;
      set({ project: prev, past: past.slice(0, -1), future: [...get().future, JSON.stringify(project)], rev: get().rev + 1 });
      checkSel(); scheduleSave();
    },
    redo: () => {
      const { future, project } = get(); if (!future.length || !project) return;
      const next = JSON.parse(future[future.length - 1]) as Project;
      set({ project: next, future: future.slice(0, -1), past: [...get().past, JSON.stringify(project)], rev: get().rev + 1 });
      checkSel(); scheduleSave();
    },
    setSel: (s) => set({ sel: s, rightOpen: !!s && get().rightOpen }),
    setTool: (t) => set({ tool: t, placing: null }),
    setView: (v) => set({ view: v }),
    setPlacing: (p) => set({ placing: p }),
    setLang: (l) => { setI18nLang(l); try { localStorage.setItem('gp:lang', l); } catch { /* ignore */ } document.documentElement.lang = l; set({ lang: l, rev: get().rev + 1 }); },
    setTheme: (t) => { try { localStorage.setItem('gp:theme', t); } catch { /* ignore */ } document.documentElement.classList.toggle('dark', t === 'dark'); set({ theme: t, rev: get().rev + 1 }); },
    showToast: (msg, ms = 2600) => set({ toast: { msg, id: Date.now(), ms } }),
    setPanels: (o) => set(o),
  };
});

export function findSel(p: Project, sel: Sel): Wall | Room | Opening | Item | undefined {
  const f = p.floors[p.cur];
  const list = sel.kind === 'item' ? f.items : sel.kind === 'wall' ? f.walls : sel.kind === 'opening' ? f.openings : f.rooms;
  return (list as { id: string }[]).find((o) => o.id === sel.id) as any;
}
export const curFloor = (p: Project) => p.floors[p.cur] || p.floors[0];

/** For text/number fields: live updates while typing, one undo step per edit */
export function useLiveEdit() {
  const open = useRef(false);
  const live = (fn: (p: Project, f: Floor) => void) => {
    const st = useEditor.getState();
    if (!open.current) { st.begin(); open.current = true; }
    st.mutate(fn, false);
  };
  const commit = () => { if (open.current) { useEditor.getState().end(true); open.current = false; } };
  return { live, commit };
}
