export function Mark({ size = 40 }: { size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 44 42" fill="none">
      <path
        fill="currentColor"
        d="M1 35 17 5a5.7 5.7 0 0110 0l3 6-5.7 11L22 17 12 36a4 4 0 01-3.5 2H3a2.2 2.2 0 01-2-3Z"
      />
      <path fill="#19cc70" d="M16 37.8 29.8 11l12.9 24.1a2 2 0 01-1.8 3h-7.1a4 4 0 01-3.6-2.1l-2.7-5.2z" />
    </svg>
  );
}
export function Brand() {
  return (
    <span className="anra-brand">
      <Mark />
      Anra
    </span>
  );
}
