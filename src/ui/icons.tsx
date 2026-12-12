// Small stroke icons, drawn once, used beside words (never instead of them).
const P = { fill: 'none', stroke: 'currentColor', 'stroke-width': 2.2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' } as const;
const svg = (d: preact.ComponentChildren) => (
  <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" class="ic" {...P}>{d}</svg>
);
export const IconPlus = () => svg(<path d="M12 5v14M5 12h14" />);
export const IconMinus = () => svg(<path d="M5 12h14" />);
export const IconBack = () => svg(<path d="M15 5l-7 7 7 7" />);
export const IconSearch = () => svg(<><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></>);
export const IconShare = () => svg(<><path d="M12 15V4M7.5 8.5 12 4l4.5 4.5" /><path d="M5 13v6h14v-6" /></>);
export const IconUndo = () => svg(<><path d="M9 7 4 12l5 5" /><path d="M4 12h10a6 6 0 0 1 0 12h-1" transform="translate(0 -6)" /></>);
export const IconPhone = () => svg(<path d="M6 3h3l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v3a3 3 0 0 1-3 3A16 16 0 0 1 3 6a3 3 0 0 1 3-3z" />);
export const IconGear = () => svg(<><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1" /></>);
export const IconClock = () => svg(<><circle cx="12" cy="12" r="8.5" /><path d="M12 7v5l3 2" /></>);
export const IconBackspace = () => svg(<><path d="M9 5h11v14H9l-6-7z" /><path d="m12 9 5 6M17 9l-5 6" /></>);
export const IconCheck = () => svg(<path d="m5 12 5 5 9-10" />);
export const IconCamera = () => svg(<><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></>);
export const IconPen = () => svg(<path d="M4 20h4L19 9l-4-4L4 16zM14 6l4 4" />);
export const IconStrike = () => svg(<><path d="M4 12h16" /><path d="M8 6h8M8 18h8" /></>);
export const IconCopy = () => svg(<><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V4H4v12h4" /></>);
export const IconDownload = () => svg(<><path d="M12 4v11M7.5 10.5 12 15l4.5-4.5" /><path d="M5 19h14" /></>);
export const IconUpload = () => svg(<><path d="M12 15V4M7.5 8.5 12 4l4.5 4.5" /><path d="M5 19h14" /></>);
export const IconQr = () => svg(<><rect x="4" y="4" width="6" height="6" /><rect x="14" y="4" width="6" height="6" /><rect x="4" y="14" width="6" height="6" /><path d="M14 14h2v2M18 14h2M14 18v2h2M18 18h2v2" /></>);
export const IconText = () => svg(<path d="M4 7V5h10v2M9 5v14M14 12V11h6v1M17 11v8" />);
