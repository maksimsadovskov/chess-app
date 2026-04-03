import { Chess } from "chess.js";

export type CastlingResult =
  | { ok: true; newFen: string; isGameOver: boolean; result?: "win" | "draw" }
  | { ok: false; reason: "illegal" | "check" };

/** Можно ли сделать короткую рокировку O-O белыми из данного FEN */
export function canCastleKingSide(fen: string): boolean {
  const current = new Chess(fen);

  if (current.turn() !== "w") return false;
  if (current.isCheck()) return false;

  const board = current.board();
  const getPiece = (fileIndex: number, rankIndexFromTop: number) =>
    board[rankIndexFromTop][fileIndex];

  const king = getPiece(4, 7); // e1
  const rook = getPiece(7, 7); // h1
  if (!king || king.type !== "k" || king.color !== "w") return false;
  if (!rook || rook.type !== "r" || rook.color !== "w") return false;

  const f1 = getPiece(5, 7);
  const g1 = getPiece(6, 7);
  if (f1 || g1) return false;

  const squares = ["e1", "f1", "g1"];
  for (const sq of squares) {
    const tmp = new Chess(fen);
    try {
      tmp.move({ from: "e1", to: sq as any });
    } catch {
      return false;
    }
    if (tmp.isCheck()) return false;
  }

  return true;
}

/** Выполнить рокировку O-O, если разрешено, и вернуть новый FEN / статус */
export function performCastleKingSide(fen: string): CastlingResult {
  if (!canCastleKingSide(fen)) {
    const current = new Chess(fen);
    return {
      ok: false,
      reason: current.isCheck() ? "check" : "illegal",
    };
  }

  const g = new Chess(fen);
  try {
    const res = g.move({ from: "e1", to: "g1" } as any);
    if (!res) {
      return { ok: false, reason: "illegal" };
    }
  } catch {
    return { ok: false, reason: "illegal" };
  }

  const newFen = g.fen();
  const isGameOver = g.isGameOver();

  let result: "win" | "draw" | undefined;
  if (isGameOver) {
    if (g.isCheckmate()) {
      result = "win";
    } else if (g.isDraw() || g.isStalemate()) {
      result = "draw";
    }
  }

  return { ok: true, newFen, isGameOver, result };
}

