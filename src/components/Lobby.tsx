import { useState, type FormEvent } from "react";
import { isRoomCode } from "../lib/useGame";

type Props = {
  name: string;
  /** Kode dari link (?kode=1234), langsung diisi di kolom gabung. */
  initialCode: string;
  onCreate: () => void;
  onJoin: (code: string) => void;
  onChangeName: () => void;
};

export default function Lobby({ name, initialCode, onCreate, onJoin, onChangeName }: Props) {
  const [code, setCode] = useState(initialCode);
  const valid = isRoomCode(code);

  const join = (e: FormEvent) => {
    e.preventDefault();
    if (valid) onJoin(code);
  };

  return (
    <div className="lobby">
      <p className="lobby-hello">
        Halo, <b>{name}</b>!{" "}
        <button type="button" className="link" onClick={onChangeName}>
          Ganti nama
        </button>
      </p>

      <div className="card lobby-card">
        <h2>Buat permainan</h2>
        <p className="hint">Dapatkan kode 4 digit, lalu bagikan ke temanmu. Kamu main Putih.</p>
        <button onClick={onCreate}>Buat kode</button>
      </div>

      <form className="card lobby-card" onSubmit={join}>
        <h2>Gabung</h2>
        <label htmlFor="code" className="hint">
          Masukkan kode dari temanmu. Kamu main Hitam.
        </label>
        <input
          id="code"
          className="code-input"
          inputMode="numeric"
          autoComplete="off"
          pattern="\d{4}"
          maxLength={4}
          placeholder="0000"
          autoFocus={!!initialCode}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 4))}
        />
        <button type="submit" disabled={!valid}>
          Gabung
        </button>
      </form>
    </div>
  );
}
