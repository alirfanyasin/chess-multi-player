import type { LogEntry } from "../lib/useGame";
import type { PeerInfo } from "../lib/protocol";

type Props = {
  gameId: string;
  hostId: string;
  isHost: boolean;
  status: string;
  myName: string;
  myDevice: string;
  myPeerId: string | null;
  opponentName: string | null;
  opponentDevice: string | null;
  opponentPeerId: string | null;
  attempts: number;
  maxAttempts: number;
  log: LogEntry[];
  players?: PeerInfo[];
  /** Tampil terbuka (saat menunggu / bermasalah). */
  open?: boolean;
};

const time = (t: number) =>
  new Date(t).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit" });

/** Rincian koneksi: siapa saya, ke mana saya menyambung, dan apa yang sedang terjadi. */
export default function ConnectionInfo(p: Props) {
  const role =
    p.status === "waiting" || (p.status === "connected" && p.isHost)
      ? "Pemain 1"
      : p.status === "connecting" || p.status === "connected"
        ? "Pemain 2"
        : "belum ditentukan";

  return (
    <details className="card conn-info" open={p.open}>
      <summary>Rincian koneksi</summary>

      <dl>
        <dt>Kode permainan</dt>
        <dd>
          <code>{p.gameId}</code>
        </dd>
        <dt>Kamu</dt>
        <dd>
          {p.myName} · {p.myDevice} · <b>{role}</b>
        </dd>
        <dt>ID koneksi kamu</dt>
        <dd>
          <code>{p.myPeerId ?? "—"}</code>
        </dd>
        <dt>ID Pemain 1</dt>
        <dd>
          <code>{p.hostId}</code>
          {p.myPeerId === p.hostId && " (kamu)"}
        </dd>
        {p.opponentName && (
          <>
            <dt>Lawan</dt>
            <dd>
              {p.opponentName} · {p.opponentDevice ?? "perangkat tidak diketahui"}
              {p.opponentPeerId && (
                <>
                  {" "}
                  · <code>{p.opponentPeerId}</code>
                </>
              )}
            </dd>
          </>
        )}
        {p.players && p.players.length > 0 && (
          <>
            <dt>Sedang main</dt>
            <dd>
              <ul className="plain">
                {p.players.map((pl, i) => (
                  <li key={i}>
                    {pl.name} · {pl.device ?? "perangkat tidak diketahui"}
                    {pl.peerId && (
                      <>
                        {" "}
                        · <code>{pl.peerId}</code>
                      </>
                    )}
                  </li>
                ))}
              </ul>
            </dd>
          </>
        )}
        {p.attempts > 0 && (
          <>
            <dt>Percobaan gagal</dt>
            <dd>
              {p.attempts} / {p.maxAttempts}
            </dd>
          </>
        )}
      </dl>

      {p.log.length > 0 && (
        <ol className="conn-log">
          {p.log.map((e, i) => (
            <li key={i}>
              <span className="muted">{time(e.at)}</span> {e.text}
            </li>
          ))}
        </ol>
      )}
    </details>
  );
}
