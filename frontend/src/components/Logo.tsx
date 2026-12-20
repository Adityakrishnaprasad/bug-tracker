export default function Logo({ size = 36 }: { size?: number }) {
  return (
    <div className="logo">
      <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
        <rect width="32" height="32" rx="9" fill="var(--lime)" />
        <g fill="none" stroke="#10150a" strokeWidth="2" strokeLinecap="round">
          <ellipse cx="16" cy="18" rx="5" ry="6.5" />
          <path d="M12 12.5a4 4 0 0 1 8 0" />
          <path d="M11 17H7M25 17h-4M11.5 22 8 24.5M20.5 22l3.5 2.5M11.5 13 8.5 10.5M20.5 13l3-2.5" />
        </g>
      </svg>
      <span>Bug Tracker</span>
    </div>
  );
}
