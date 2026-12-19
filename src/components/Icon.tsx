const P: Record<string, string> = {
  fence: '<path d="M4 21V7l2-3 2 3v14M16 21V7l2-3 2 3v14M8 10h8M8 16h8M3 21h18"/>',
  dice: '<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9" r="1.2" fill="currentColor"/><circle cx="15" cy="15" r="1.2" fill="currentColor"/><circle cx="15" cy="9" r="1.2" fill="currentColor"/><circle cx="9" cy="15" r="1.2" fill="currentColor"/>',
  check: '<path d="M9 11l3 3 8-8"/><path d="M20 12v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9"/>', wand: '<path d="M4 20L16 8M14 4v3M12 6h3M19 9v3M17.5 10.5h3M18 3v2M17 4h2"/>', box3: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 12l8-4.5M12 12v9M12 12L4 7.5"/>', building: '<path d="M4 21V5l8-2v18M12 8l8 2v11M8 9v.01M8 13v.01M8 17v.01M16 13v.01M16 17v.01M2 21h20"/>', phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>', mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>', cut: '<path d="M4 12h16M8 6l-4 6 4 6M16 6l4 6-4 6"/>',
  sel: '<path d="M6 4l12 8-5 1-3 5z"/>', wall: '<path d="M3 10h18v4H3z"/>', room: '<rect x="4" y="4" width="16" height="16"/>',
  door: '<path d="M6 20V4m0 0a14 14 0 0 1 14 16M3 20h18"/>', win: '<path d="M3 9h18M3 15h18M3 7v10M21 7v10"/>', pan: '<path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"/>',
  undo: '<path d="M9 7L4 12l5 5M4 12h11a5 5 0 0 1 0 10h-2"/>', redo: '<path d="M15 7l5 5-5 5M20 12H9a5 5 0 0 0 0 10h2"/>', search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', rot: '<path d="M20 12a8 8 0 1 1-3-6.2M20 4v5h-5"/>', copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 4H6a2 2 0 0 0-2 2v10"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>', flip: '<path d="M12 3v18M8 7L4 12l4 5M16 7l4 5-4 5"/>', layers: '<path d="M12 3l9 5-9 5-9-5zM3 13l9 5 9-5"/>', home: '<path d="M3 11l9-7 9 7v9H3z"/>',
  cube: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 12l8-4.5M12 12v9M12 12L4 7.5"/>', coin: '<circle cx="12" cy="12" r="8"/><path d="M9 10h6M9 14h6M12 7v10"/>', sheet: '<path d="M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h7"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>', sofa: '<path d="M4 11V8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v3M3 11h18v6H3zM5 17v2M19 17v2"/>', chev: '<path d="M9 6l6 6-6 6"/>', down: '<path d="M6 9l6 6 6-6"/>',
  dl: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>', up: '<path d="M12 20V9M7 14l5-5 5 5M5 4h14"/>', print: '<path d="M7 9V3h10v6M7 17H4v-7h16v7h-3M7 14h10v7H7z"/>', sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>', edit: '<path d="M4 20h4L19 9l-4-4L4 16zM14 6l4 4"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  fit: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>', cloud: '<path d="M7 18a5 5 0 1 1 1-9.9A6 6 0 0 1 19.5 10 4 4 0 0 1 18 18z"/>', image: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 16l5-5 4 4 3-3 6 6"/><circle cx="16" cy="9" r="1.5"/>',
  file: '<path d="M6 3h9l4 4v14H6zM14 3v5h5"/>', walk: '<circle cx="13" cy="4" r="2"/><path d="M9 21l2-6 3 2v5M7 12l3-4h4l2 4M11 9l-1 6"/>', orbit: '<ellipse cx="12" cy="12" rx="9" ry="4"/><circle cx="12" cy="12" r="2"/>',
};
export function Icon({ n, size = 20, className = '', sw = 1.8 }: { n: keyof typeof P | string; size?: number; className?: string; sw?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className} dangerouslySetInnerHTML={{ __html: P[n] || '' }} />;
}
export function Logo({ size = 28, word = true, className = '' }: { size?: number; word?: boolean; className?: string }) {
  return (
    <span className={'inline-flex items-center gap-2.5 ' + className}>
      <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden={word} role={word ? undefined : 'img'} aria-label={word ? undefined : 'GerPrint'}>
        <path d="M16 33H27V50H5V14H59V33H37V50" fill="none" stroke="currentColor" strokeWidth="5.8" strokeLinecap="square" />
      </svg>
      {word && <span className="font-extrabold tracking-tight" style={{ fontSize: size * 0.68 }}>GerPrint</span>}
    </span>
  );
}
