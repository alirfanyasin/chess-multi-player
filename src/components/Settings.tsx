import { TIME_CONTROLS } from "../lib/timeControl";
import { PIECE_STYLES, type PieceStyleId } from "../lib/pieces";

type Props = {
  timeControl: string;
  canChangeTimeControl: boolean;
  onTimeControlChange: (id: string) => void;
  pieceStyle: PieceStyleId;
  onPieceStyleChange: (id: PieceStyleId) => void;
};

export default function Settings(p: Props) {
  return (
    <div className="card settings">
      <h2>Pengaturan</h2>

      <label htmlFor="tc">Waktu (untuk kedua pemain)</label>
      <select
        id="tc"
        value={p.timeControl}
        disabled={!p.canChangeTimeControl}
        onChange={(e) => p.onTimeControlChange(e.target.value)}
      >
        {TIME_CONTROLS.map((t) => (
          <option key={t.id} value={t.id}>
            {t.label}
          </option>
        ))}
      </select>
      <p className="hint">Bisa diubah sebelum langkah pertama atau setelah permainan selesai.</p>

      <label htmlFor="pieces">Gaya bidak (hanya di layarmu)</label>
      <select id="pieces" value={p.pieceStyle} onChange={(e) => p.onPieceStyleChange(e.target.value as PieceStyleId)}>
        {PIECE_STYLES.map((s) => (
          <option key={s.id} value={s.id}>
            {s.label}
          </option>
        ))}
      </select>
    </div>
  );
}
