/** Фигуры для ленты «Путь чемпиона» — единый визуальный размер (Unicode в SVG для кросс-браузерности). */

const symFont = '"Segoe UI Symbol", "Apple Color Emoji", "Noto Color Emoji", sans-serif';

type PieceProps = { className?: string };

export function RibbonPawnDone({ className }: PieceProps) {
  return (
    <svg className={className} viewBox="0 0 64 64" width="72" height="72" aria-hidden>
      <text
        x="32"
        y="46"
        fontSize="52"
        textAnchor="middle"
        fill="#9ca3af"
        style={{ fontFamily: symFont }}
      >
        ♟
      </text>
    </svg>
  );
}

export function RibbonKnightActive({ className }: PieceProps) {
  return (
    <svg className={className} viewBox="0 0 64 64" width="72" height="72" aria-hidden>
      <text
        x="32"
        y="46"
        fontSize="52"
        textAnchor="middle"
        fill="#0d47a1"
        style={{ fontFamily: symFont }}
      >
        ♞
      </text>
    </svg>
  );
}

export function RibbonBishopActive({ className }: PieceProps) {
  return (
    <svg className={className} viewBox="0 0 64 64" width="72" height="72" aria-hidden>
      <text
        x="32"
        y="46"
        fontSize="52"
        textAnchor="middle"
        fill="#1b5e20"
        style={{ fontFamily: symFont }}
      >
        ♝
      </text>
    </svg>
  );
}

/** Все фигуры по кругу — «цель впереди», полупрозрачные */
const LOCKED_RING_PIECES = ["♟", "♞", "♝", "♜", "♛", "♚"] as const;

export function RibbonLockedGoalRing({ className }: PieceProps) {
  const cx = 32;
  const cy = 33;
  const r = 21;
  return (
    <svg className={className} viewBox="0 0 64 64" width="72" height="72" aria-hidden>
      {LOCKED_RING_PIECES.map((ch, i) => {
        const deg = (i * 60 - 90) * (Math.PI / 180);
        const x = cx + r * Math.cos(deg);
        const y = cy + r * Math.sin(deg);
        return (
          <text
            key={i}
            x={x}
            y={y}
            fontSize="15"
            textAnchor="middle"
            dominantBaseline="central"
            fill="rgba(100, 116, 139, 0.4)"
            style={{ fontFamily: symFont }}
          >
            {ch}
          </text>
        );
      })}
    </svg>
  );
}
