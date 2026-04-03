import { Chess } from "chess.js";
import type { TeachSegment } from "./KidsTeachHintsOverlay";

const MAX_SEGMENTS = 48;

/** Клетка с доски (react-chessboard может отдать регистр/пробелы). */
export function normalizeSquare(sq: string): string | null {
  const s = String(sq ?? "")
    .trim()
    .toLowerCase();
  if (!/^[a-h][1-8]$/.test(s)) return null;
  return s;
}

/** Чтобы chess.js отдал ходы с клетки, если в FEN чужой ход — подменяем только активную сторону. */
function fenWithSideToMove(fen: string, side: "w" | "b"): string {
  const parts = fen.trim().split(/\s+/);
  if (parts.length < 2) return fen;
  parts[1] = side;
  return parts.join(" ");
}

/** Если геометрия дала 0 сегментов или в FEN не ход этой фигуры — chess.js вернёт ходы. */
function appendVerboseMovesAsFallback(g: Chess, from: string, out: TeachSegment[]): void {
  const seen = new Set(out.map((s) => s.to));
  let verbose: any[];
  try {
    verbose = g.moves({ square: from as any, verbose: true }) as any[];
  } catch {
    return;
  }
  if (!verbose?.length) return;
  for (const m of verbose) {
    if (seen.has(m.to)) continue;
    seen.add(m.to);
    const isCap =
      typeof m.isCapture === "function" ? m.isCapture() : !!m.captured;
    out.push({ to: m.to, isCapture: isCap });
    if (out.length >= MAX_SEGMENTS) break;
  }
}

function fileIndex(sq: string): number {
  return sq.charCodeAt(0) - 97;
}

function rankNumber(sq: string): number {
  return parseInt(sq[1]!, 10);
}

function makeSquare(fileIdx: number, rankNum: number): string | null {
  if (fileIdx < 0 || fileIdx > 7 || rankNum < 1 || rankNum > 8) return null;
  return String.fromCharCode(97 + fileIdx) + rankNum;
}

function stepSquare(from: string, df: number, dr: number): string | null {
  return makeSquare(fileIndex(from) + df, rankNumber(from) + dr);
}

const ROOK_DIRS: [number, number][] = [
  [0, 1],
  [0, -1],
  [1, 0],
  [-1, 0],
];
const BISHOP_DIRS: [number, number][] = [
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];
const KNIGHT_OFFSETS: [number, number][] = [
  [1, 2],
  [2, 1],
  [-1, 2],
  [-2, 1],
  [-1, -2],
  [-2, -1],
  [1, -2],
  [2, -1],
];
const KING_OFFSETS: [number, number][] = [
  [0, 1],
  [0, -1],
  [1, 0],
  [-1, 0],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];

type PieceOnBoard = { type: string; color: "w" | "b" };

function pushIfFreeOrCapture(
  g: Chess,
  to: string,
  moving: PieceOnBoard,
  out: TeachSegment[]
): void {
  const p = g.get(to as any);
  if (!p) {
    out.push({ to, isCapture: false });
    return;
  }
  if (p.color !== moving.color) {
    out.push({ to, isCapture: true });
  }
}

function slide(
  g: Chess,
  from: string,
  piece: PieceOnBoard,
  dirs: [number, number][],
  out: TeachSegment[]
): void {
  for (const [df, dr] of dirs) {
    for (let s = 1; s <= 7; s++) {
      const to = stepSquare(from, df * s, dr * s);
      if (!to) break;
      const occ = g.get(to as any);
      if (!occ) {
        out.push({ to, isCapture: false });
        continue;
      }
      if (occ.color !== piece.color) {
        out.push({ to, isCapture: true });
      }
      break;
    }
  }
}

function leaps(
  g: Chess,
  from: string,
  piece: PieceOnBoard,
  offsets: [number, number][],
  out: TeachSegment[]
): void {
  for (const [df, dr] of offsets) {
    const to = stepSquare(from, df, dr);
    if (!to) continue;
    pushIfFreeOrCapture(g, to, piece, out);
  }
}

function pawnSegments(g: Chess, from: string, piece: PieceOnBoard, out: TeachSegment[]): void {
  const f = fileIndex(from);
  const r = rankNumber(from);
  const dir = piece.color === "w" ? 1 : -1;
  const startRank = piece.color === "w" ? 2 : 7;

  const one = makeSquare(f, r + dir);
  if (one) {
    const blockOne = g.get(one as any);
    if (!blockOne) {
      out.push({ to: one, isCapture: false });
      if (r === startRank) {
        const two = makeSquare(f, r + 2 * dir);
        if (two && !g.get(two as any)) {
          out.push({ to: two, isCapture: false });
        }
      }
    }
  }

  for (const df of [-1, 1] as const) {
    const cap = makeSquare(f + df, r + dir);
    if (!cap) continue;
    const occ = g.get(cap as any);
    if (occ && occ.color !== piece.color) {
      out.push({ to: cap, isCapture: true });
    }
  }

  /** Взятие на проходе: целевая клетка пуста в FEN, но есть в легальных ходах chess.js */
  addPawnEnPassantFromLegal(g, from, out);
}

/** Легальное взятие на проходе (клетка назначения не совпадает с обычным взятием по диагонали). */
function addPawnEnPassantFromLegal(g: Chess, from: string, out: TeachSegment[]): void {
  const verbose = g.moves({ square: from as any, verbose: true });
  const seen = new Set(out.map((s) => s.to));
  for (const m of verbose) {
    if (m.piece === "p" && m.isEnPassant() && !seen.has(m.to)) {
      seen.add(m.to);
      out.push({ to: m.to, isCapture: true });
    }
  }
}

/** Рокировка: клетка g1/c1 или g8/c8 — только из легальных ходов (учёт шахов по пути). */
function addKingCastlingFromLegal(g: Chess, from: string, out: TeachSegment[]): void {
  const verbose = g.moves({ square: from as any, verbose: true });
  const seen = new Set(out.map((s) => s.to));
  for (const m of verbose) {
    if (
      m.piece === "k" &&
      (m.isKingsideCastle() || m.isQueensideCastle()) &&
      !seen.has(m.to)
    ) {
      seen.add(m.to);
      out.push({ to: m.to, isCapture: false });
    }
  }
}

/**
 * Куда «по правилам движения фигуры» можно пойти с клетки (геометрия + свои/чужие на пути).
 * Не зависит от того, чей ход в FEN и от связок — чтобы подсказка не пропадала у ладьи и др.
 * Режим задачи (чемпион и т.д.) сюда не вмешивается — только наглядное «как ходит фигура».
 */
export function buildPieceTeachSegments(fen: string, fromSquare: string): TeachSegment[] | null {
  try {
    const from = normalizeSquare(fromSquare);
    if (!from) return null;

    const g = new Chess(fen);
    const piece = g.get(from as any) as PieceOnBoard | null;
    if (!piece) return null;

    const out: TeachSegment[] = [];

    switch (piece.type) {
      case "r":
        slide(g, from, piece, ROOK_DIRS, out);
        break;
      case "b":
        slide(g, from, piece, BISHOP_DIRS, out);
        break;
      case "q":
        slide(g, from, piece, [...ROOK_DIRS, ...BISHOP_DIRS], out);
        break;
      case "n":
        leaps(g, from, piece, KNIGHT_OFFSETS, out);
        break;
      case "k":
        leaps(g, from, piece, KING_OFFSETS, out);
        addKingCastlingFromLegal(g, from, out);
        break;
      case "p":
        pawnSegments(g, from, piece, out);
        break;
      default:
        return null;
    }

    if (out.length === 0) {
      appendVerboseMovesAsFallback(g, from, out);
    }
    if (out.length === 0) {
      try {
        const g2 = new Chess(fenWithSideToMove(fen, piece.color));
        appendVerboseMovesAsFallback(g2, from, out);
      } catch {
        /* ignore */
      }
    }

    return out.length ? out : null;
  } catch {
    return null;
  }
}
