'use client';
import { useEffect, useState } from 'react';
import { supabase } from './supabase';

export function useUser() {
  const [email, setEmail] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const sb = supabase(); if (!sb) { setReady(true); return; }
    sb.auth.getSession().then(({ data }) => { setEmail(data.session?.user.email ?? null); setReady(true); });
    const { data: sub } = sb.auth.onAuthStateChange((_e, s) => setEmail(s?.user.email ?? null));
    return () => sub.subscription.unsubscribe();
  }, []);
  return { email, ready, cloud: !!supabase() };
}
export async function signOut() { await supabase()?.auth.signOut(); }
