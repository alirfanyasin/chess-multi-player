import { useState } from "react";
import { useGame, type GameResult } from "../lib/useGame";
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

export default function Game({ name }: { name: string }) {
  const g = useGame(name);
  const [pieceStyle, setPieceStyle] = useState<PieceStyleId>(readPieceStyle);
  const opponent = g.opponentName ?? "Lawan";
  const nameOf = (c: Color) => (c === g.myColor ? name : opponent);

  const info = (open: boolean) => (
    <ConnectionInfo
      gameId={g.gameId}
      hostId={g.hostId}
      isHost={g.isHost}
      status={g.status}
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
      <div className="card center">
        <p>Permainan sudah penuh: sudah ada dua pemain.</p>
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
        <button onClick={() => location.reload()}>Coba lagi</button>
        {info(false)}
      </div>
    );
  }

  if (g.status === "ended") {
    return (
      <div className="card center">
        <p>
          {g.endedBy === "kicked"
            ? "Sesi kamu diakhiri oleh lawan."
            : "Kamu sudah keluar. Sesi kamu berakhir."}
        </p>
        <button onClick={() => location.reload()}>Masuk lagi</button>
      </div>
    );
  }

  if (g.status === "failed") {
    return (
      <div className="card center">
        <p>Gagal tersambung. Coba pakai jaringan lain (misalnya Wi-Fi rumah).</p>
        {g.error && <p className="hint">{g.error}</p>}
        {g.attempts > 0 && <StuckHint hostId={g.hostId} />}
        <button onClick={() => location.reload()}>Muat ulang</button>
        {info(true)}
      </div>
    );
  }

  const connection = (() => {
    switch (g.status) {
      case "starting":
        return g.lostOpponent ? "Lawan keluar. Menyiapkan permainan baru…" : "Menyiapkan koneksi…";
      case "waiting":
        return g.lostOpponent
          ? "Lawan keluar. Permainan diulang dari awal, menunggu lawan baru…"
          : "Menunggu lawan membuka web…";
      case "connecting":
        return "Menyambung ke lawan…";
      default:
        return `Tersambung dengan ${opponent}`;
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
              <p>
                Kamu main <b>{colorLabel(g.myColor)}</b>. Minta temanmu membuka web ini juga.
              </p>
            ) : (
              <p>{connection}</p>
            )}
            {g.attempts > 0 && g.status !== "waiting" && (
              <>
                <p className="hint">
                  Percobaan gagal {g.attempts}/{g.maxAttempts}: Pemain 1 tidak menjawab.
                </p>
                <StuckHint hostId={g.hostId} />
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
        {g.isDefaultGameId && (
          <p className="hint">
            Catatan: <code>VITE_GAME_ID</code> belum diatur, jadi kode default yang dipakai.
          </p>
        )}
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

function StuckHint({ hostId }: { hostId: string }) {
  return (
    <p className="hint stuck">
      ID Pemain 1 (<code>{hostId}</code>) masih dipegang tab lain yang tidak merespons. Biasanya ini tab yang lupa
      ditutup di HP/laptop lain dan sedang tertidur. Buka tab itu lalu tekan <b>Keluar dari sesi</b> (atau tutup
      tabnya); setelah ±1 menit tempatnya kosong dan kamu otomatis jadi Pemain 1.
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
