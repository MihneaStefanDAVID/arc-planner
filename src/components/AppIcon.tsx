/** Inline rendition of the app mark (see branding/icon-source.svg) for in-app chrome. */
export function AppIcon({ size = 18, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 1024 1024" className={className} aria-hidden>
      <rect width="1024" height="1024" rx="224" fill="currentColor" opacity={0.001} />
      <path
        d="M 704.85 282.2 A 300 300 0 1 1 282.2 319.15"
        fill="none"
        stroke="currentColor"
        strokeWidth="92"
        strokeLinecap="round"
      />
      <circle cx="704.85" cy="282.2" r="58" fill="currentColor" />
    </svg>
  );
}
