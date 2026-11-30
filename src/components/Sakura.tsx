/** Sakura blossom mark: five notched petals around a deep-pink center. */
export const SAKURA_PETAL = "M32 31 C25 25 21.5 15 26 9.5 L32 13.5 L38 9.5 C42.5 15 39 25 32 31 Z";

export function Sakura({ size = 24, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden>
      <g>
        {[0, 72, 144, 216, 288].map((r) => (
          <path key={r} d={SAKURA_PETAL} fill="#f9a8d4" stroke="#f472b6" strokeWidth="1.6" strokeLinejoin="round" transform={`rotate(${r} 32 32)`} />
        ))}
      </g>
      {[36, 108, 180, 252, 324].map((r) => (
        <g key={r} transform={`rotate(${r} 32 32)`}>
          <line x1="32" y1="32" x2="32" y2="24.5" stroke="#db2777" strokeWidth="1.4" strokeLinecap="round" />
          <circle cx="32" cy="23.8" r="1.5" fill="#db2777" />
        </g>
      ))}
      <circle cx="32" cy="32" r="3.6" fill="#fdf2f8" stroke="#db2777" strokeWidth="1.4" />
    </svg>
  );
}
