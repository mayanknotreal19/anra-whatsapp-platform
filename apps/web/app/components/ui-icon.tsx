const paths = {
  dashboard: "M3 3h7v9H3zM14 3h7v5h-7zM3 16h7v5H3zM14 12h7v9h-7z",
  users:
    "M3 20v-1a5 5 0 015-5h3a5 5 0 015 5v1M9.5 10a3.5 3.5 0 100-7 3.5 3.5 0 000 7ZM16 4a3.4 3.4 0 010 6.5M18 14a5 5 0 013.5 5v1",
  userPlus: "M2 20v-1a5 5 0 015-5h4a5 5 0 015 5v1M9 10a3.5 3.5 0 100-7 3.5 3.5 0 000 7ZM19 6v6M16 9h6",
  megaphone: "M4 8h5l11-5v16L9 14H4a2 2 0 01-2-2v-2a2 2 0 012-2zM9 8v6M5 14l2 7h4l-2-7M22 10v2",
  send: "M21.5 2.5 2 10.7l8.4 2.9 2.9 8.4zM10.4 13.6 21 3",
  wallet:
    "M20 9V8a2 2 0 00-2-2H5a2 2 0 010-4h12v4M3 4v15a2 2 0 002 2h13a2 2 0 002-2v-2M21 11h-5a3 3 0 000 6h5zM16 14h.2",
  target: "M21 12a9 9 0 11-9-9M17 12a5 5 0 11-5-5m0 5 7-7m-2 2V4l3-3v3h3l-3 3z",
  arrowRight: "M4 12h16m-7-7 7 7-7 7",
  arrowUpRight: "M5 19 19 5M6 5h13v13",
  plus: "M5 12h14M12 5v14",
  clock: "M21.5 12a9.5 9.5 0 11-19 0 9.5 9.5 0 0119 0ZM12 6v6l4 2",
  search: "M17.5 10a7.5 7.5 0 11-15 0 7.5 7.5 0 0115 0ZM16 16l5 5",
  check: "m4 12 5 5L20 6",
  checkCheck: "m1 12 5 5L16 6M11 15l2 2L23 6",
  close: "M5 5l14 14M19 5 5 19",
  filter: "M3 6h3m4 0h11M3 18h11m4 0h3M10 6a2 2 0 11-4 0 2 2 0 014 0Zm8 12a2 2 0 11-4 0 2 2 0 014 0Z",
  download: "M3 15v5h18v-5M12 3v13m-5-5 5 5 5-5",
  upload: "M3 15v5h18v-5M12 16V3M7 8l5-5 5 5",
  external: "M14 3h7v7m0-7L10 14M9 5H5a2 2 0 00-2 2v12a2 2 0 002 2h12a2 2 0 002-2v-4",
  chevronDown: "m5 9 7 7 7-7",
  activity: "M2 12h5l3-9 4 18 3-9h5",
  sparkles:
    "M10 3c1.5 7 2.5 8 9 9.5C12.5 14 11.5 15 10 22c-1.5-7-2.5-8-9-9.5C7.5 11 8.5 10 10 3ZM19 2v6m-3-3h6m-2 12v4m-2-2h4",
  message: "M5 20.5 6 17a9.2 9.2 0 115 2.8q-1.2-.1-2.4-.6zM8 10h8m-8 4h5",
  settings:
    "m9.5 4 .6-2h3.8l.6 2 2.5 1.5 2.1-.6L21 8.2 19.5 10v4l1.5 1.8-1.9 3.3-2.1-.6-2.5 1.5-.6 2h-3.8l-.6-2L7 18.5l-2.1.6L3 15.8 4.5 14v-4L3 8.2l1.9-3.3L7 5.5zM15.4 12a3.4 3.4 0 11-6.8 0 3.4 3.4 0 016.8 0Z",
  file: "M5 2h9l5 5v15H5zM14 2v6h5M9 12h6m-6 4h6",
  bot: "M7 7h10a4 4 0 014 4v5a4 4 0 01-4 4H7a4 4 0 01-4-4v-5a4 4 0 014-4zM12 7V3M10.5 3h3M8 12v2m8-2v2M1 12v3m22-3v3",
  book: "M12 6Q8 3 2 4v15q6-1 10 2 4-3 10-2V4q-6-1-10 2v15",
  shield: "M12 2q4 3 9 3v6q0 7-9 11-9-4-9-11V5q5 0 9-3zM8 12l3 3 5-6",
  bell: "M3 17h18l-2.5-4V9A6.5 6.5 0 005.5 9v4zM10 20q2 3 4 0",
  phone: "m6 2 3 6-2 2a14 14 0 007 7l2-2 6 3-1 3q-.5 1-2 1A19 19 0 012 5q0-1.5 1-2z",
  lock: "M5 10h14v11H5zM8 10V7a4 4 0 018 0v3m-4 5v2",
  link: "m9 15 6-6m-5-2 3-3a5 5 0 017 7l-3 3m-3 3-3 3a5 5 0 01-7-7l3-3",
  workflow: "M3 3h7v7H3zM14 14h7v7h-7zM6.5 10v5q0 2.5 2.5 2.5h5",
  zap: "M14 2 4 14h7l-1 8 10-12h-7z",
  info: "M22 12a10 10 0 11-20 0 10 10 0 0120 0ZM12 11v5m0-9v.3",
  save: "M4 3h12l5 5v13H3V3zM8 3v6h7V3M8 21v-7h8v7",
  key: "M14 14a6.5 6.5 0 116-11 6.5 6.5 0 01-6 11ZM11 13l-8 8m3-3-3-3m6 0-2-2",
  chart: "M4 20v-7m5 7V5m6 15V9m5 11V2",
  alert: "M10.2 4a2 2 0 013.6 0l8 14a2 2 0 01-1.8 3H4a2 2 0 01-1.8-3zM12 9v4m0 4v.2",
  menu: "M3 6h18M3 12h18M3 18h18",
  logout: "M10 4H4v16h6m-1-8h12l-5-5m5 5-5 5",
  badge:
    "m12 2 3 1.5 3.5.5.9 3.3 2.1 2.7-1 3.4.1 3.6-3 1.7L15.5 21l-3.5-.5-3.5.5-2.1-2.3-3-1.7.1-3.6-1-3.4 2.1-2.7.9-3.3L9 3.5zM8 12l3 3 5-6",
  eye: "M2 12q10-15 20 0-10 15-20 0ZM15 12a3 3 0 11-6 0 3 3 0 016 0Z",
  eyeOff: "M3 3l18 18M3 9l-1 3q6 9 14 6M9 5q7-2 13 7l-2 3",
  smile: "M22 12a10 10 0 11-20 0 10 10 0 0120 0ZM8 14q4 5 8 0M9 9v.3m6-.3v.3",
  mic: "M9 5a3 3 0 016 0v7a3 3 0 01-6 0zM5 11a7 7 0 0014 0m-7 7v4",
  camera: "M3 7h4l2-3h6l2 3h4v13H3zM15.5 13a3.5 3.5 0 11-7 0 3.5 3.5 0 017 0Z",
  building: "M4 21V3h11v18M15 9h5v12M2 21h20M8 7h3m-3 4h3m-3 4h3",
} as const;
export type IconName = keyof typeof paths;
export function Icon({ name, size = 20, className }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d={paths[name]} />
    </svg>
  );
}
