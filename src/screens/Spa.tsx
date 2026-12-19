'use client';
import { useNav } from '@/lib/nav';
import HomeScreen from './HomeScreen';
import EditorScreen from './EditorScreen';
import LoginScreen from './LoginScreen';

/** Single-page shell for the static preview build */
export default function Spa() {
  const s = useNav((n) => n.screen);
  if (s.name === 'editor') return <EditorScreen key={s.id} id={s.id} />;
  if (s.name === 'login') return <LoginScreen />;
  return <HomeScreen />;
}
