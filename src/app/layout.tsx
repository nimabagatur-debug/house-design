import type { Metadata, Viewport } from 'next';
import './globals.css';
import { Boot } from '@/components/Boot';

export const metadata: Metadata = {
  title: 'GerPrint — гэрийн төлөвлөгч · house planner',
  description: 'Байшингаа өөрөө төлөвлө: 2D зураг, 3D, төсөв, техникийн зураг. Plan a house in 2D and 3D, estimate the cost and get technical drawings.',
  icons: { icon: '/favicon.svg' },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#202932' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="mn" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link href="https://fonts.googleapis.com/css2?family=Manrope:wght@500;600;700;800&display=swap" rel="stylesheet" />
        <script dangerouslySetInnerHTML={{ __html: "try{if(localStorage.getItem('gp:theme')==='dark')document.documentElement.classList.add('dark');var l=localStorage.getItem('gp:lang');if(l)document.documentElement.lang=l}catch(e){}" }} />
      </head>
      <body>
        <Boot />
        {children}
        <div id="print-area" />
      </body>
    </html>
  );
}
