export type GameId = "dino" | "breach";

const DEPTHS = [0, 1, 2, 3, 4, 5];
const RINGS = [70, 118, 166, 214, 262];

export default function GamePoster({ id }: { id: GameId }) {
  if (id === "dino") {
    return (
      <svg viewBox="0 0 600 720" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <rect width="600" height="720" fill="#12271f" />
        {DEPTHS.map((depth) => {
          const half = 330 * 0.72 ** depth;
          return <rect key={depth} x={300 - half} y={300 - half * 1.1} width={half * 2} height={half * 2.2} fill={["#183629", "#1f4634", "#295a41", "#37734f", "#559060", "#f2d98a"][depth]} />;
        })}
        <path d="M0 720 237 364h126l237 356Z" fill="#0c1b15" opacity=".55" />
        <g className="poster-beast" fill="#07120d">
          <path d="M262 372c-4-34 2-62 20-80 10-10 14-22 15-36 2-20 17-31 39-30l36 4c10 1 15 8 14 17l-1 12-40 4 34 8c-4 13-15 19-31 18-12 24-12 42-5 62 6 20 6 40-2 60l8 56h-27l-12-45-20 2-5 43h-27l8-62c-9-10-13-20-12-33-30 15-62 15-96-4 38 5 75 0 104-13Z" />
          <circle cx="345" cy="243" r="5" fill="#ff5a36" />
        </g>
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 600 720" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="600" height="720" fill="#1b1440" />
      {RINGS.map((radius, index) => (
        <circle
          key={radius}
          className="poster-ring"
          cx="300"
          cy="290"
          r={radius}
          fill="none"
          stroke={["#ffd9a0", "#ff9a62", "#f0625f", "#a8468f", "#5b36a0"][index]}
          strokeWidth="30"
          pathLength="100"
          strokeDasharray={`${78 - index * 3} ${22 + index * 3}`}
          style={{ rotate: `${-55 + index * 67}deg` }}
        />
      ))}
      <circle cx="300" cy="290" r="26" fill="#fff6e6" />
    </svg>
  );
}
