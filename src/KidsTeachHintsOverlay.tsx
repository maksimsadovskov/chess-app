import { useEffect, useState } from "react";
import type { CSSProperties } from "react";
import "./kids-teach-hints-overlay.css";

export type TeachSegment = { to: string; isCapture: boolean };

function squareCenter(
  square: string,
  boardWidth: number,
  orientation: "white" | "black"
): { x: number; y: number } {
  const file = square.charCodeAt(0) - 97;
  const rank = parseInt(square[1]!, 10);
  const sq = boardWidth / 8;
  const rowFromTop = 8 - rank;
  if (orientation === "white") {
    return { x: file * sq + sq / 2, y: rowFromTop * sq + sq / 2 };
  }
  return {
    x: (7 - file) * sq + sq / 2,
    y: (7 - rowFromTop) * sq + sq / 2,
  };
}

type Props = {
  from: string;
  segments: TeachSegment[];
  boardWidth: number;
  orientation: "white" | "black";
  /** Меняется при каждой новой подсказке — перезапуск анимации */
  animationKey: number;
};

export function KidsTeachHintsOverlay({
  from,
  segments,
  boardWidth,
  orientation,
  animationKey,
}: Props) {
  const [phase, setPhase] = useState<"grow" | "march">("grow");

  useEffect(() => {
    setPhase("grow");
    const t = window.setTimeout(() => setPhase("march"), 300);
    return () => window.clearTimeout(t);
  }, [animationKey, from, segments]);

  const sq = boardWidth / 8;
  const ringR = Math.max(10, sq * 0.22);

  return (
    <svg
      className="kids-teach-hints-svg"
      width={boardWidth}
      height={boardWidth}
      viewBox={`0 0 ${boardWidth} ${boardWidth}`}
      aria-hidden
    >
      <g className="kids-teach-hints-group">
        {segments.map((seg, i) => {
          const p1 = squareCenter(from, boardWidth, orientation);
          const p2 = squareCenter(seg.to, boardWidth, orientation);
          const len = Math.hypot(p2.x - p1.x, p2.y - p1.y);
          const lineClass =
            phase === "grow" ? "kids-teach-line kids-teach-line--grow" : "kids-teach-line kids-teach-line--march";

          return (
            <g key={`${seg.to}-${i}-${animationKey}`}>
              <line
                x1={p1.x}
                y1={p1.y}
                x2={p2.x}
                y2={p2.y}
                className={lineClass}
                style={
                  {
                    ["--teach-len" as string]: `${len}px`,
                  } as CSSProperties
                }
                stroke="#ffd54f"
              />
              <circle
                className="kids-teach-target-ring"
                cx={p2.x}
                cy={p2.y}
                r={ringR}
              />
              {seg.isCapture && (
                <text
                  x={p2.x}
                  y={p2.y - ringR - 4}
                  textAnchor="middle"
                  className="kids-teach-capture-icon"
                >
                  ✦
                </text>
              )}
            </g>
          );
        })}
      </g>
    </svg>
  );
}
