'use client';
import HomeScreen from '@/screens/HomeScreen';
import Spa from '@/screens/Spa';
import { SPA } from '@/lib/nav';

export default function Page() { return SPA ? <Spa /> : <HomeScreen />; }
