import type { ReactNode } from "react";

const shapes: Record<string, ReactNode> = {
  mark: <><path d="M3 13h4l2.3-6 3.3 10 2.4-6H21"/><path d="M4 5h3m10 14h3" opacity=".55"/></>,
  dashboard: <><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M10 9v11"/></>,
  qr: <><path d="M3 3h6v6H3zM15 3h6v6h-6zM3 15h6v6H3zM15 15h3v3h3v3h-6zM21 13v2M12 12v4m-8-4h5"/></>,
  book: <><path d="M4 5h7a2 2 0 0 1 2 2v13a3 3 0 0 0-3-2H4zm9 2a2 2 0 0 1 2-2h5v13h-5a2 2 0 0 0-2 2"/></>,
  power: <><path d="M12 3v9m-5.6-6.4a8.8 8.8 0 1 0 11.2 0"/></>,
  activity: <path d="M2 12h5l2.6-6 4.4 12 2.5-6H22"/>,
  impact: <><path d="m13 2-8 12h6l-1 8 9-13h-6z"/></>,
  road: <><path d="M8 3 4 21M16 3l4 18m-8-17v3m0 4v3m0 4v2"/></>,
  phone: <><rect x="7" y="2.5" width="10" height="19" rx="2"/><path d="M11 18h2"/></>,
  arrow: <path d="M4 12h15m-6-6 6 6-6 6"/>,
  external: <path d="M6 18 18 6M8 6h10v10"/>,
  user: <><circle cx="12" cy="8" r="3"/><path d="M5 20v-2a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v2"/></>,
  message: <><path d="M4 4h16v12H9l-5 4z"/><path d="M8 9h8m-8 3h5"/></>,
  alert: <><path d="M12 3 2.8 19h18.4z"/><path d="M12 9v4m0 3h.01"/></>,
  pin: <><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="2.4"/></>,
  check: <path d="m5 12 4 4L19 6"/>,
  hospital: <><path d="M4 21V7h5V3h6v4h5v14H4zm4-5h1m6 0h1m-5 5v-4h2v4m-1-14v5m-2.5-2.5h5"/></>,
  inbox: <><path d="M4 6h16l2 9v4H2v-4z"/><path d="M2 15h6l2 2h4l2-2h6"/></>,
  copy: <><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V4H4v12h4"/></>,
  call: <path d="M6 3h4l1 4-3 2a14 14 0 0 0 7 7l2-3 4 1v4a3 3 0 0 1-3 3A17 17 0 0 1 3 6a3 3 0 0 1 3-3Z"/>,
};

export function Icon({ name, size = 20 }: { name: string; size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">{shapes[name]}</svg>;
}
