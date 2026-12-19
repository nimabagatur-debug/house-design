import type { Project } from './types';
import { fix, projectArea } from './project';
import { supabase } from './supabase';

export interface ProjectMeta { id: string; name: string; updatedAt: string; area: number; floors: number; cloud?: boolean }
const IDX = 'gp:index', KEY = (id: string) => 'gp:project:' + id;

function readIndex(): ProjectMeta[] { try { return JSON.parse(localStorage.getItem(IDX) || '[]'); } catch { return []; } }
function writeIndex(v: ProjectMeta[]) { try { localStorage.setItem(IDX, JSON.stringify(v)); } catch { /* storage full or blocked */ } }
const metaOf = (p: Project, cloud = false): ProjectMeta => ({ id: p.id, name: p.name, updatedAt: p.updatedAt || new Date().toISOString(), area: Math.round(projectArea(p) * 10) / 10, floors: p.floors.length, cloud });

async function userId(): Promise<string | null> {
  const sb = supabase(); if (!sb) return null;
  const { data } = await sb.auth.getSession();
  return data.session?.user.id ?? null;
}

/** Saves locally always, and to Supabase when signed in. Throws if the cloud save fails. */
export async function saveProject(p: Project): Promise<'local' | 'cloud'> {
  p.updatedAt = new Date().toISOString();
  try { localStorage.setItem(KEY(p.id), JSON.stringify(p)); } catch { /* ignore */ }
  const idx = readIndex().filter((m) => m.id !== p.id); idx.unshift(metaOf(p)); writeIndex(idx.slice(0, 200));
  const uid = await userId();
  if (!uid) return 'local';
  const sb = supabase()!;
  const id = /^[0-9a-f-]{36}$/i.test(p.id) ? p.id : undefined;
  const row = { user_id: uid, name: p.name, data: p, floor_area: projectArea(p), floors: p.floors.length, ...(id ? { id } : {}) };
  const { data, error } = await sb.from('projects').upsert(row).select('id').single();
  if (error) throw error;
  if (data && data.id !== p.id) {
    // the cloud assigned a proper uuid: move the local copy to it
    try { localStorage.removeItem(KEY(p.id)); } catch { /* ignore */ }
    p.id = data.id;
    try { localStorage.setItem(KEY(p.id), JSON.stringify(p)); } catch { /* ignore */ }
    writeIndex([metaOf(p), ...readIndex().filter((m) => m.id !== p.id && m.id !== row.data.id)]);
  }
  return 'cloud';
}

export async function loadProject(id: string): Promise<Project | null> {
  const uid = await userId();
  if (uid) {
    const { data } = await supabase()!.from('projects').select('data,id').eq('id', id).maybeSingle();
    if (data) return fix({ ...(data.data as object), id: data.id });
  }
  try { const s = localStorage.getItem(KEY(id)); if (s) return fix(JSON.parse(s)); } catch { /* ignore */ }
  return null;
}

export async function listProjects(): Promise<ProjectMeta[]> {
  const local = readIndex();
  const uid = await userId();
  if (!uid) return local;
  const { data } = await supabase()!.from('projects').select('id,name,updated_at,floor_area,floors').order('updated_at', { ascending: false }).limit(100);
  const cloud: ProjectMeta[] = (data || []).map((r: any) => ({ id: r.id, name: r.name, updatedAt: r.updated_at, area: Math.round((r.floor_area || 0) * 10) / 10, floors: r.floors || 1, cloud: true }));
  const ids = new Set(cloud.map((c) => c.id));
  return [...cloud, ...local.filter((l) => !ids.has(l.id))].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function deleteProject(id: string) {
  try { localStorage.removeItem(KEY(id)); } catch { /* ignore */ }
  writeIndex(readIndex().filter((m) => m.id !== id));
  if (await userId()) await supabase()!.from('projects').delete().eq('id', id);
}

/** Keeps a just-created project in memory so the editor can open it before the first save finishes */
const pending = new Map<string, Project>();
export const stashProject = (p: Project) => pending.set(p.id, p);
export const takeStashed = (id: string) => { const p = pending.get(id); pending.delete(id); return p || null; };

/** Partners from the config file plus, when Supabase is set up, the public "partners" table */
export async function listPartners(): Promise<import('@/config/partners').Partner[]> {
  const { PARTNERS } = await import('@/config/partners');
  const sb = supabase(); if (!sb) return PARTNERS;
  try {
    const { data, error } = await sb.from('partners').select('*').eq('active', true);
    if (error || !data?.length) return PARTNERS;
    return [...(data as any[]).map((d) => ({ ...d, templates: Array.isArray(d.templates) ? d.templates : [] })), ...PARTNERS.filter((p) => !p.demo)];
  } catch { return PARTNERS; }
}
