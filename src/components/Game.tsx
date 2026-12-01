import { useState } from "react";
import { useGame, type GameResult, type Room } from "../lib/useGame";
import { opposite, type Color } from "../lib/protocol";
import { formatClock } from "../lib/timeControl";
import type { PieceStyleId } from "../lib/pieces";
import GameBoard from "./GameBoard";
import MoveList from "./MoveList";
import Settings from "./Settings";
import ConnectionInfo from "./ConnectionInfo";

const colorLabel = (c: Color) => (c === "w" ? "Putih" : "Hitam");
const PIECE_KEY = "catur-berdua:pieces";

function readPieceStyle(): PieceStyleId {
  try {
    const v = localStorage.getItem(PIECE_KEY);
    if (v === "simbol" || v === "koin") return v;
  } catch {
    /* abaikan */
  }
  return "klasik";
}

type Props = {
  name: string;
  room: Room;
  /** Kode acak berganti karena bentrok. */
  onCodeChange: (code: string) => void;
  /** Ulangi koneksi dengan kode yang sama. */
  onRetry: () => void;
  /** Kembali ke lobi (buat / gabung kode). */
  onExit: () => void;
};

export default function Game({ name, room, onCodeChange, onRetry, onExit }: Props) {
  const g = useGame(name, room, onCodeChange);
  const [copied, setCopied] = useState(false);
  const [pieceStyle, setPieceStyle] = useState<PieceStyleId>(readPieceStyle);
  const opponent = g.opponentName ?? "Lawan";
  const nameOf = (c: Color) => (c === g.myColor ? name : opponent);

  const info = (open: boolean) => (
    <ConnectionInfo
      code={g.code}
      hostId={g.hostId}
      isHost={g.isHost}
      myName={name}
      myDevice={g.myDevice}
      myPeerId={g.myPeerId}
      opponentName={g.opponentName}
      opponentDevice={g.opponentDevice}
      opponentPeerId={g.opponentPeerId}
      attempts={g.attempts}
      maxAttempts={g.maxAttempts}
      log={g.log}
      players={g.players}
      open={open}
    />
  );

  const exitButtons = (
    <div className="row">
      <button onClick={onRetry}>Coba lagi</button>
      <button className="secondary" onClick={onExit}>
        Kembali ke lobi
      </button>
    </div>
  );

  const share = async () => {
    const url = `${location.origin}${location.pathname}?kode=${g.code}`;
    const text = `Main catur bareng aku! Kode: ${g.code}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: "Catur Berdua", text, url });
        return;
      }
      await navigator.clipboard.writeText(`${text}\n${url}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* dibatalkan */
    }
  };

  const changePieceStyle = (v: PieceStyleId) => {
    setPieceStyle(v);
    try {
      localStorage.setItem(PIECE_KEY, v);
    } catch {
      /* abaikan */
    }
  };

  if (g.status === "full") {
    return (
      <div className="card center stack">
        <p>
          Permainan dengan kode <b>{g.code}</b> sudah penuh: sudah ada dua pemain.
        </p>
        {g.players.length > 0 && (
          <ul className="plain">
            {g.players.map((p, i) => (
              <li key={i}>
                <b>{p.name}</b> · {p.device ?? "perangkat tidak diketahui"}
              </li>
            ))}
          </ul>
        )}
        <p className="hint">
          Kalau salah satunya tab kamu sendiri yang lupa ditutup (mis. di HP), buka tab itu lalu tekan
          &nbsp;<b>Keluar dari sesi</b>, atau tutup tabnya.
        </p>
        {exitButtons}
        {info(false)}
      </div>
    );
  }

  if (g.status === "ended") {
    return (
      <div className="card center stack">
        <p>
          {g.endedBy === "kicked"
            ? "Sesi kamu diakhiri oleh lawan."
            : "Kamu sudah keluar. Sesi kamu berakhir."}
        </p>
        <button onClick={onExit}>Kembali ke lobi</button>
      </div>
    );
  }

  if (g.status === "notfound") {
    return (
      <div className="card center stack">
        <p>
          Kode <b>{g.code}</b> tidak ditemukan.
        </p>
        <p className="hint">Pastikan kodenya benar dan temanmu sudah menekan “Buat kode” dan masih membuka halamannya.</p>
        {exitButtons}
        {info(false)}
      </div>
    );
  }

  if (g.status === "failed") {
    return (
      <div className="card center stack">
        <p>Gagal tersambung{g.error ? `: ${g.error}` : "."}</p>
        {!g.isHost && g.attempts > 0 && <StuckHint code={g.code} />}
        <p className="hint">Kalau terus gagal, coba pakai jaringan lain (misalnya Wi-Fi rumah).</p>
        {exitButtons}
        {info(true)}
      </div>
    );
  }

  const connection = (() => {
    switch (g.status) {
      case "starting":
        return g.isHost ? `Menyiapkan kode ${g.code}…` : "Menyiapkan koneksi…";
      case "waiting":
        return g.lostOpponent
          ? `Lawan keluar. Permainan diulang dari awal, menunggu lawan baru (kode ${g.code})…`
          : `Menunggu lawan bergabung dengan kode ${g.code}…`;
      case "connecting":
        return g.lostOpponent
          ? `Lawan terputus. Mencoba menyambung ulang ke kode ${g.code}…`
          : `Menyambung ke kode ${g.code}…`;
      default:
        return `Tersambung dengan ${opponent} · Kode ${g.code}`;
    }
  })();

  const resultText = g.result ? describeResult(g.result, nameOf) : null;
  const connected = g.status === "connected";
  const showBoard = connected;
  const oppColor = opposite(g.myColor);

  const clockOf = (c: Color) =>
    g.timeLeft
      ? {
          text: formatClock(g.timeLeft[c]),
          running: g.clockRunning && g.turn === c,
          low: g.timeLeft[c] < 20_000,
        }
      : null;

  return (
    <div className="game">
      <section className="play">
        <div className={`status ${connected ? "ok" : "warn"}`}>{connection}</div>

        {showBoard ? (
          <>
            <PlayerTag
              label={opponent}
              color={oppColor}
              active={!g.result && g.turn === oppColor}
              clock={clockOf(oppColor)}
            />
            <GameBoard
              fen={g.fen}
              myColor={g.myColor}
              canMove={g.canMove}
              lastMove={g.lastMove}
              checkSquare={g.checkSquare}
              pieceStyle={pieceStyle}
              onMove={g.makeMove}
            />
            <PlayerTag
              label={`${name} (kamu)`}
              color={g.myColor}
              active={!g.result && g.turn === g.myColor}
              clock={clockOf(g.myColor)}
            />
          </>
        ) : (
          <div className="card center waiting">
            <div className="spinner" />
            {g.status === "waiting" ? (
              <>
                <p>Bagikan kode ini ke temanmu:</p>
                <div className="room-code">{g.code}</div>
                <button onClick={share}>{copied ? "Link disalin ✓" : "Bagikan link"}</button>
                <p className="hint">
                  Kamu main <b>{colorLabel(g.myColor)}</b>. Temanmu pilih “Gabung” lalu masukkan kode di atas.
                </p>
              </>
            ) : (
              <p>{connection}</p>
            )}
            {g.attempts > 0 && g.status === "connecting" && (
              <>
                <p className="hint">
                  Percobaan {g.attempts}/{g.maxAttempts} gagal.
                </p>
                <StuckHint code={g.code} />
              </>
            )}
          </div>
        )}
      </section>

      <aside className="side">
        <div className="card info">
          {resultText ? (
            <p className="result">{resultText}</p>
          ) : connected ? (
            <p className={g.inCheck ? "check" : ""}>
              {g.inCheck && "Skak! "}
              {g.turn === g.myColor ? "Giliranmu." : `Giliran ${opponent}.`}
              {g.timeLeft && g.history.length < 2 && (
                <span className="hint block">Jam mulai berjalan setelah langkah pertama kedua pemain.</span>
              )}
            </p>
          ) : (
            <p className="hint">Permainan dimulai saat lawan tersambung.</p>
          )}

          {g.drawOffer === "received" && !g.result && (
            <div className="offer">
              <p>{opponent} menawarkan remis.</p>
              <div className="row">
                <button onClick={g.acceptDraw}>Terima</button>
                <button className="secondary" onClick={g.declineDraw}>
                  Tolak
                </button>
              </div>
            </div>
          )}

          <div className="actions">
            {g.result ? (
              <button onClick={g.newGame} disabled={!connected}>
                Main lagi (tukar warna)
              </button>
            ) : (
              <div className="row">
                <button
                  className="secondary"
                  disabled={!connected || g.drawOffer !== null}
                  onClick={g.offerDraw}
                >
                  {g.drawOffer === "sent" ? "Remis ditawarkan…" : "Tawarkan remis"}
                </button>
                <button
                  className="secondary"
                  disabled={!connected}
                  onClick={() => confirm("Yakin mau menyerah?") && g.resign()}
                >
                  Menyerah
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="card session">
          <div className="row">
            {connected && (
              <button
                className="secondary"
                onClick={() =>
                  confirm(`Akhiri sesi ${opponent}? Permainan akan diulang dan tempatnya bisa dipakai orang lain.`) &&
                  g.kickOpponent()
                }
              >
                Keluarkan lawan
              </button>
            )}
            <button
              className="secondary danger"
              onClick={() => confirm("Yakin mau keluar? Sesimu akan berakhir.") && g.leaveSession()}
            >
              Keluar dari sesi
            </button>
          </div>
        </div>

        <Settings
          timeControl={g.tc}
          canChangeTimeControl={g.canChangeTimeControl}
          onTimeControlChange={g.setTimeControl}
          pieceStyle={pieceStyle}
          onPieceStyleChange={changePieceStyle}
        />

        {info(!connected)}

        <MoveList history={g.history} />
      </aside>
    </div>
  );
}

function describeResult(r: GameResult, nameOf: (c: Color) => string): string {
  const win = r.winner ? `${nameOf(r.winner)} (${colorLabel(r.winner)}) menang` : "";
  switch (r.reason) {
    case "checkmate":
      return `Skakmat! ${win}.`;
    case "resign":
      return `${nameOf(r.by!)} menyerah. ${win}.`;
    case "timeout":
      return r.winner
        ? `Waktu ${nameOf(r.by!)} habis. ${win}.`
        : `Waktu ${nameOf(r.by!)} habis, tapi lawannya tidak punya bahan untuk skakmat. Remis.`;
    case "agreement":
      return "Remis disepakati.";
    case "stalemate":
      return "Remis: stalemate (tidak ada langkah legal).";
    case "repetition":
      return "Remis: posisi berulang 3 kali.";
    case "insufficient":
      return "Remis: material tidak cukup untuk skakmat.";
    case "fifty":
      return "Remis: aturan 50 langkah.";
  }
}

function StuckHint({ code }: { code: string }) {
  return (
    <p className="hint stuck">
      Kode <b>{code}</b> terdaftar, tapi pembuatnya tidak merespons. Biasanya tabnya sedang tertidur (mis. HP
      terkunci atau tab di belakang). Minta temanmu membuka lagi tab tersebut, atau membuat kode baru.
    </p>
  );
}

type ClockView = { text: string; running: boolean; low: boolean } | null;

function PlayerTag({
  label,
  color,
  active,
  clock,
}: {
  label: string;
  color: Color;
  active: boolean;
  clock: ClockView;
}) {
  return (
    <div className={`player ${active ? "active" : ""}`}>
      <span className={`dot ${color}`} />
      <span>{label}</span>
      <span className="muted">{colorLabel(color)}</span>
      {clock && (
        <span className={`clock ${clock.running ? "running" : ""} ${clock.low ? "low" : ""}`}>{clock.text}</span>
      )}
    </div>
  );
}
