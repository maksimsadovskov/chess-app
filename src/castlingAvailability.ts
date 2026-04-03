import { Chess } from "chess.js";

export type CastlingBarState = { kingSide: boolean; queenSide: boolean };

/** Кнопки рокировки только когда ход стороны из задачи и в позиции есть O-O / O-O-O. */
export function getCastlingAvailability(
  fen: string,
  puzzleSideToMove: "white" | "black"
): CastlingBarState {
  try {
    const g = new Chess(fen);
    const wantW = puzzleSideToMove === "white";
    if ((wantW && g.turn() !== "w") || (!wantW && g.turn() !== "b")) {
      return { kingSide: false, queenSide: false };
    }
    const color = g.turn();
    const kings = g.findPiece({ type: "k", color });
    if (!kings.length) return { kingSide: false, queenSide: false };
    const kingSquare = kings[0]!;
    const verbose = g.moves({ square: kingSquare as any, verbose: true });
    let kingSide = false;
    let queenSide = false;
    for (const m of verbose) {
      if (m.isKingsideCastle()) kingSide = true;
      if (m.isQueensideCastle()) queenSide = true;
    }
    return { kingSide, queenSide };
  } catch {
    return { kingSide: false, queenSide: false };
  }
}
