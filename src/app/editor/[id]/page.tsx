import EditorClient from './EditorClient';

// Static preview builds prerender one placeholder path; normal builds render any id on demand.
export function generateStaticParams() { return process.env.NEXT_PUBLIC_SPA === '1' ? [{ id: 'preview' }] : []; }

export default function EditorPage({ params }: { params: { id: string } }) { return <EditorClient id={params.id} />; }
