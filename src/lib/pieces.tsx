import type { CustomPieces, Piece } from "react-chessboard/dist/chessboard/types";

export type PieceStyleId = "klasik" | "simbol" | "koin";

export const PIECE_STYLES: { id: PieceStyleId; label: string }[] = [
  { id: "klasik", label: "Klasik" },
  { id: "simbol", label: "Simbol (huruf catur)" },
  { id: "koin", label: "Koin (bidak di dalam lingkaran)" },
];

// Glyph bidak "hitam" (terisi) dipakai untuk kedua warna; warnanya diatur lewat fill.
// ︎ memaksa tampil sebagai teks, bukan emoji (terutama di iPhone).
const GLYPH: Record<string, string> = {
  K: "♚︎",
  Q: "♛︎",
  R: "♜︎",
  B: "♝︎",
  N: "♞︎",
  P: "♟︎",
};

const FONT = "'Segoe UI Symbol', 'Noto Sans Symbols 2', 'DejaVu Sans', 'Apple Symbols', serif";

const ALL: Piece[] = ["wK", "wQ", "wR", "wB", "wN", "wP", "bK", "bQ", "bR", "bB", "bN", "bP"];

function build(render: (white: boolean, glyph: string, type: string) => JSX.Element): CustomPieces {
  const pieces: CustomPieces = {};
  for (const p of ALL) {
    const white = p[0] === "w";
    const type = p[1];
    pieces[p] = ({ squareWidth }) => (
      <svg width={squareWidth} height={squareWidth} viewBox="0 0 100 100" style={{ display: "block" }}>
        {render(white, GLYPH[type], type)}
      </svg>
    );
  }
  return pieces;
}

/** Simbol: glyph catur besar dengan garis tepi tegas. */
const simbol = build((white, glyph) => (
  <text
    x="50"
    y="54"
    textAnchor="middle"
    dominantBaseline="central"
    fontSize="86"
    fontFamily={FONT}
    fill={white ? "#ffffff" : "#1b1b1b"}
    stroke={white ? "#1b1b1b" : "#000000"}
    strokeWidth={white ? 3 : 1.5}
    paintOrder="stroke"
    style={{ filter: "drop-shadow(0 2px 1.5px rgba(0,0,0,.35))" }}
  >
    {glyph}
  </text>
));

/** Koin: bidak di dalam lingkaran seperti token permainan papan. Raja diberi cincin emas. */
const koin = build((white, glyph, type) => (
  <g style={{ filter: "drop-shadow(0 2px 2px rgba(0,0,0,.4))" }}>
    <circle
      cx="50"
      cy="50"
      r="42"
      fill={white ? "#f7efdf" : "#2b2622"}
      stroke={type === "K" ? "#d4a017" : white ? "#9a8a6c" : "#000"}
      strokeWidth={type === "K" ? 6 : 3}
    />
    <circle cx="50" cy="50" r="34" fill="none" stroke={white ? "#d9ccb2" : "#47403a"} strokeWidth="1.5" />
    <text
      x="50"
      y="53"
      textAnchor="middle"
      dominantBaseline="central"
      fontSize="50"
      fontFamily={FONT}
      fill={white ? "#2b2622" : "#f7efdf"}
    >
      {glyph}
    </text>
  </g>
));

export function getCustomPieces(style: PieceStyleId): CustomPieces | undefined {
  if (style === "simbol") return simbol;
  if (style === "koin") return koin;
  return undefined; // klasik = bawaan react-chessboard
}
