type BrandMarkProps = {
  size?: number;
  className?: string;
};

export default function BrandMark({ size = 40, className = "" }: BrandMarkProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label="Ethone" className={className}>
      <g fill="currentColor">
        <rect x="6" y="8" width="52" height="11" rx="5.5" />
        <rect x="6" y="26.5" width="24" height="11" rx="5.5" />
        <rect x="6" y="45" width="52" height="11" rx="5.5" />
      </g>
      <circle cx="45" cy="32" r="8" fill="#ff5a36" />
    </svg>
  );
}
