import { Chessboard } from "react-chessboard";
import type { CSSProperties } from "react";
import type { Color } from "../lib/protocol";
import { getCustomPieces, type PieceStyleId } from "../lib/pieces";

type Props = {
  fen: string;
  myColor: Color;
  canMove: boolean;
  lastMove: { from: string; to: string } | null;
  checkSquare: string | null;
  pieceStyle: PieceStyleId;
  onMove: (from: string, to: string, promotion?: string) => boolean;
};

export default function GameBoard({ fen, myColor, canMove, lastMove, checkSquare, pieceStyle, onMove }: Props) {
  const styles: Record<string, CSSProperties> = {};
  if (lastMove) {
    styles[lastMove.from] = { background: "rgba(255, 214, 64, 0.45)" };
    styles[lastMove.to] = { background: "rgba(255, 214, 64, 0.6)" };
  }
  if (checkSquare) {
    styles[checkSquare] = {
      background: "radial-gradient(circle, rgba(230, 40, 40, 0.9) 0%, rgba(230, 40, 40, 0.3) 60%, transparent 80%)",
    };
  }

  return (
    <div className="board">
      <Chessboard
        id="board"
        position={fen}
        boardOrientation={myColor === "w" ? "white" : "black"}
        arePiecesDraggable={canMove}
        isDraggablePiece={({ piece }) => canMove && piece[0] === myColor}
        // Untuk promosi, `piece` berisi bidak pilihan (mis. "wQ").
        onPieceDrop={(from, to, piece) => onMove(from, to, piece[1].toLowerCase())}
        customSquareStyles={styles}
        customPieces={getCustomPieces(pieceStyle)}
        customDarkSquareStyle={{ backgroundColor: "#b58863" }}
        customLightSquareStyle={{ backgroundColor: "#f0d9b5" }}
        animationDuration={200}
      />
    </div>
  );
}
