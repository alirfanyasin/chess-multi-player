import { useCallback, useEffect, useReducer, useRef } from "react";
import Peer, { type DataConnection } from "peerjs";
import { Chess, type Square } from "chess.js";
import { opposite, type Clock, type Color, type ManualEnd, type Message, type PeerInfo, type Snapshot } from "./protocol";
import { findTimeControl, formatClock, initialClock, NO_CLOCK } from "./timeControl";

/**
 * Awalan ID koneksi di server sinyal PeerJS (dipakai bersama banyak aplikasi),
 * supaya kode 4 digit kita tidak bentrok dengan aplikasi lain.
 */
const ID_PREFIX =
  (import.meta.env.VITE_GAME_ID as string | undefined)?.trim() || "catur-berdua-7q3xk9";

/**
 * Server ICE untuk menembus NAT. STUN cukup kalau kedua pemain di jaringan
 * yang "ramah"; antar jaringan berbeda (data seluler/CGNAT, WiFi kantor)
 * butuh TURN server yang meneruskan data. Isi VITE_TURN_* di .env / Vercel.
 */
const TURN: RTCIceServer | null = (() => {
  const env = import.meta.env;
  const urls = ((env.VITE_TURN_URLS as string | undefined) ?? "")
    .split(",")
    .map((u) => u.trim())
    .filter(Boolean);
  const username = (env.VITE_TURN_USERNAME as string | undefined)?.trim();
  const credential = (env.VITE_TURN_CREDENTIAL as string | undefined)?.trim();
  // TURN tanpa username/credential membuat RTCPeerConnection error, jadi abaikan.
  return urls.length && username && credential ? { urls, username, credential } : null;
})();

function iceServers(): RTCIceServer[] {
  const servers: RTCIceServer[] = [
    { urls: ["stun:stun.l.google.com:19302", "stun:stun.cloudflare.com:3478"] },
  ];
  if (TURN) servers.push(TURN);
  // Cadangan: TURN publik bawaan PeerJS (gratis, tapi sering penuh/mati).
  servers.push({
    urls: ["turn:eu-0.turn.peerjs.com:3478", "turn:us-0.turn.peerjs.com:3478"],
    username: "peerjs",
    credential: "peerjsp",
  });
  return servers;
}
const PEER_OPTIONS = { config: { iceServers: iceServers() } };
export const hasTurnServer = !!TURN;

/** Kode permainan: 4 digit angka. */
export const isRoomCode = (v: string) => /^\d{4}$/.test(v);
export const randomRoomCode = () => String(Math.floor(Math.random() * 10_000)).padStart(4, "0");
/** ID koneksi milik pembuat kode. */
const roomPeerId = (code: string) => `${ID_PREFIX}-${code}`;

export type Room = {
  code: string;
  /** host = membuat kode (Pemain 1), guest = gabung dengan kode lawan. */
  role: "host" | "guest";
  /** True kalau sesi ini dilanjutkan setelah refresh. */
  resumed?: boolean;
};

const CONNECT_TIMEOUT_MS = 8_000;
/**
 * Kalau pembuat kode me-refresh / menutup browser secara paksa, ID-nya bisa
 * masih tercatat di server sinyal sebentar. Selama itu kita terus mencoba ulang.
 */
const MAX_CONNECT_ATTEMPTS = 10;
/** Pembuat kode yang me-refresh mencoba merebut kembali kodenya selama ±30 detik. */
const MAX_CLAIM_ATTEMPTS = 10;
const CLAIM_RETRY_MS = 3_000;
const HEARTBEAT_MS = 3_000;
const PEER_TIMEOUT_MS = 10_000;
const RETRY_MS = 1_500;
const CLOCK_TICK_MS = 100;
/** Toleransi lag: lawan baru dinyatakan kehabisan waktu oleh kita setelah lewat 2 detik. */
const FLAG_GRACE_MS = 2_000;

export type Status =
  | "starting" // sedang menyiapkan koneksi
  | "waiting" // saya Pemain 1, menunggu lawan
  | "connecting" // saya Pemain 2, sedang menyambung
  | "connected"
  | "full"
  | "notfound" // kode yang dimasukkan tidak ada
  | "failed"
  | "ended"; // sesi saya sudah berakhir (keluar sendiri / dikeluarkan lawan)

export type EndedBy = "self" | "kicked";

export type LogEntry = { at: number; text: string };
const MAX_LOG = 12;

/** Label singkat perangkat & browser, mis. "HP Android · Chrome". */
export function deviceLabel(): string {
  const ua = navigator.userAgent;
  const os = /iPhone|iPod/.test(ua)
    ? "HP iPhone"
    : /iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)
      ? "iPad"
      : /Android/.test(ua)
        ? /Mobile/.test(ua)
          ? "HP Android"
          : "Tablet Android"
        : /Windows/.test(ua)
          ? "Windows"
          : /Mac OS X/.test(ua)
            ? "Mac"
            : /CrOS/.test(ua)
              ? "Chromebook"
              : /Linux/.test(ua)
                ? "Linux"
                : "Perangkat lain";
  const browser = /Edg\//.test(ua)
    ? "Edge"
    : /OPR\/|Opera/.test(ua)
      ? "Opera"
      : /SamsungBrowser/.test(ua)
        ? "Samsung Internet"
        : /Firefox|FxiOS/.test(ua)
          ? "Firefox"
          : /Chrome|CriOS/.test(ua)
            ? "Chrome"
            : /Safari/.test(ua)
              ? "Safari"
              : "Browser";
  return `${os} · ${browser}`;
}

export type ResultReason =
  | "checkmate"
  | "resign"
  | "timeout"
  | "agreement"
  | "stalemate"
  | "repetition"
  | "insufficient"
  | "fifty";

export type GameResult = {
  reason: ResultReason;
  winner: Color | null;
  /** Yang menyerah / kehabisan waktu. */
  by: Color | null;
};

type State = {
  status: Status;
  /** Kode permainan yang sedang dipakai (bisa berganti kalau kode acak bentrok). */
  code: string;
  isHost: boolean;
  myColor: Color;
  opponentName: string | null;
  opponentDevice: string | null;
  opponentPeerId: string | null;
  /** ID koneksi saya di server sinyal (null = belum terdaftar). */
  myPeerId: string | null;
  /** Berapa kali menyambung ke Pemain 1 gagal berturut-turut. */
  attempts: number;
  /** Riwayat singkat proses koneksi, untuk ditampilkan saat menunggu. */
  log: LogEntry[];
  /** Pemain yang sedang main (diisi saat status "full"). */
  players: PeerInfo[];
  /** True kalau lawan pernah tersambung lalu pergi (permainan diulang dari awal). */
  lostOpponent: boolean;
  /** Kenapa sesi saya berakhir (hanya saat status "ended"). */
  endedBy: EndedBy | null;
  error: string | null;
  tc: string;
  /** Sisa waktu saat giliran sekarang dimulai (null = tanpa waktu). */
  clock: Clock | null;
  end: ManualEnd | null;
  drawOffer: "sent" | "received" | null;
};

export function useGame(myName: string, room: Room, onCodeChange?: (code: string) => void) {
  const chess = useRef(new Chess()).current;
  const [, rerender] = useReducer((x: number) => x + 1, 0);
  const s = useRef<State>({
    status: "starting",
    code: room.code,
    isHost: room.role === "host",
    myColor: "w",
    opponentName: null,
    opponentDevice: null,
    opponentPeerId: null,
    myPeerId: null,
    attempts: 0,
    log: [],
    players: [],
    lostOpponent: false,
    endedBy: null,
    error: null,
    tc: NO_CLOCK,
    clock: null,
    end: null,
    drawOffer: null,
  }).current;
  const connRef = useRef<DataConnection | null>(null);
  /** Kapan jam yang sedang jalan mulai berdetak (null = jam berhenti). */
  const turnStart = useRef<number | null>(null);
  /** Diisi oleh effect koneksi: keluar sendiri / keluarkan lawan. */
  const actions = useRef<{ leave: () => void; kick: () => void }>({ leave: () => {}, kick: () => {} });

  const update = useCallback(
    (patch: Partial<State>) => {
      Object.assign(s, patch);
      rerender();
    },
    [s],
  );

  const note = useCallback(
    (text: string) => {
      s.log = [...s.log.slice(-(MAX_LOG - 1)), { at: Date.now(), text }];
      rerender();
    },
    [s],
  );

  const send = useCallback((m: Message) => {
    const c = connRef.current;
    if (c?.open) c.send(m);
  }, []);

  // ---------- Jam catur ----------
  // Jam mulai berjalan setelah kedua pemain melakukan langkah pertamanya.

  const clockRunning = () =>
    !!s.clock && turnStart.current !== null && chess.history().length >= 2 && !s.end && !chess.isGameOver();

  const remaining = (c: Color): number => {
    if (!s.clock) return Infinity;
    const elapsed = clockRunning() && chess.turn() === c ? performance.now() - turnStart.current! : 0;
    return s.clock[c] - elapsed;
  };

  const currentClock = (): Clock | null => (s.clock ? { w: remaining("w"), b: remaining("b") } : null);

  /** Hentikan jam (mis. saat lawan terputus) tanpa kehilangan sisa waktu. */
  const pauseClock = () => {
    s.clock = currentClock();
    turnStart.current = null;
  };
  const resumeClock = () => {
    turnStart.current = performance.now();
  };

  // ---------- State ----------

  const loadPgn = (pgn: string) => {
    if (!pgn) return chess.reset();
    try {
      chess.loadPgn(pgn);
    } catch {
      chess.reset();
    }
  };

  const snapshot = (): Snapshot => ({ pgn: chess.pgn(), tc: s.tc, clock: currentClock(), end: s.end });

  const loadSnapshot = (g: Snapshot) => {
    loadPgn(g.pgn);
    s.tc = g.tc;
    s.clock = g.clock;
    s.end = g.end;
    s.drawOffer = null;
  };

  /** Sesi baru / lawan pergi: papan dan jam kembali ke awal. */
  const resetBoard = () => {
    chess.reset();
    s.end = null;
    s.drawOffer = null;
    s.clock = initialClock(s.tc);
    turnStart.current = null;
  };

  const applyNewGame = useCallback(() => {
    chess.reset();
    s.myColor = opposite(s.myColor);
    s.end = null;
    s.drawOffer = null;
    s.clock = initialClock(s.tc);
    resumeClock();
    rerender();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const applySettings = (tc: string) => {
    s.tc = findTimeControl(tc).id;
    // Sebelum langkah pertama, jam langsung disetel ulang. Setelah permainan
    // selesai, jam baru berubah saat "Main lagi".
    if (chess.history().length === 0) s.clock = initialClock(s.tc);
    rerender();
  };

  const applyEnd = (end: ManualEnd, clock: Clock | null) => {
    if (s.end || chess.isGameOver()) return;
    pauseClock();
    if (clock) s.clock = clock;
    s.end = end;
    s.drawOffer = null;
    rerender();
  };

  useEffect(() => {
    let disposed = false;
    let peer: Peer | null = null;
    let lastSeen = 0;
    const myDevice = deviceLabel();
    /** Pernah tersambung ke pembuat kode di sesi ini. */
    let everConnected = false;
    const timers = new Set<number>();
    const later = (fn: () => void, ms: number) => {
      const t = window.setTimeout(() => {
        timers.delete(t);
        if (!disposed) fn();
      }, ms);
      timers.add(t);
      return t;
    };

    function handle(msg: Message, conn: DataConnection) {
      switch (msg.type) {
        case "hello": {
          // Setiap lawan baru = sesi baru, mulai dari papan awal.
          resetBoard();
          conn.send({
            type: "welcome",
            name: myName,
            device: myDevice,
            yourColor: opposite(s.myColor),
            game: snapshot(),
          } satisfies Message);
          resumeClock();
          note(`Lawan masuk: ${msg.name} (${msg.device ?? "perangkat tidak diketahui"}).`);
          update({
            opponentName: msg.name,
            opponentDevice: msg.device ?? null,
            opponentPeerId: conn.peer,
            status: "connected",
            lostOpponent: false,
            drawOffer: null,
          });
          break;
        }
        case "welcome":
          loadSnapshot(msg.game);
          resumeClock();
          everConnected = true;
          note(`Tersambung ke ${msg.name} (${msg.device ?? "perangkat tidak diketahui"}).`);
          update({
            myColor: msg.yourColor,
            opponentName: msg.name,
            opponentDevice: msg.device ?? null,
            opponentPeerId: conn.peer,
            attempts: 0,
            status: "connected",
            lostOpponent: false,
          });
          break;
        case "full":
          connRef.current = null;
          conn.close();
          peer?.destroy();
          note("Ditolak: permainan sudah penuh.");
          update({ status: "full", players: msg.players ?? [] });
          break;
        case "move":
          if (s.end) break;
          try {
            chess.move({ from: msg.from, to: msg.to, promotion: msg.promotion });
          } catch {
            console.warn("Langkah tidak valid dari lawan diabaikan:", msg);
            break;
          }
          if (msg.clock) s.clock = msg.clock;
          resumeClock();
          update({ drawOffer: null });
          break;
        case "settings":
          applySettings(msg.tc);
          break;
        case "end":
          applyEnd(msg.end, msg.clock);
          break;
        case "draw-offer":
          if (!s.end) update({ drawOffer: "received" });
          break;
        case "draw-decline":
          update({ drawOffer: null });
          break;
        case "new-game":
          applyNewGame();
          break;
        case "leave":
          onLost(conn);
          break;
        case "kick":
          shutdown("kicked");
          break;
        case "ping":
          break;
      }
    }

    /** Lawan pergi: permainan diulang dari awal dan saya menunggu / menyambung ulang. */
    function onLost(conn: DataConnection) {
      if (connRef.current !== conn) return;
      connRef.current = null;
      conn.close();
      opponentGone();
    }

    function opponentGone() {
      if (disposed) return;
      resetBoard();
      note(`Koneksi dengan ${s.opponentName ?? "lawan"} terputus.`);
      const gone = { lostOpponent: true, opponentName: null, opponentDevice: null, opponentPeerId: null };
      if (s.isHost) {
        update({ status: "waiting", ...gone });
      } else {
        // Pembuat kode hilang (mungkin cuma refresh): coba sambung lagi ke kode yang sama.
        update({ status: "connecting", attempts: 0, ...gone });
        later(connectToHost, RETRY_MS);
      }
    }

    /** Akhiri sesi saya: putuskan semua koneksi dan jangan menyambung ulang. */
    function shutdown(by: EndedBy) {
      if (disposed) return;
      disposed = true;
      timers.forEach(clearTimeout);
      const c = connRef.current;
      connRef.current = null;
      if (c?.open && by === "self") c.send({ type: "leave" } satisfies Message);
      // Beri sedikit waktu agar pesan "leave" sempat terkirim.
      window.setTimeout(() => {
        c?.close();
        peer?.destroy();
      }, 300);
      resetBoard();
      update({ status: "ended", endedBy: by, opponentName: null, lostOpponent: false, myPeerId: null });
    }

    actions.current = {
      leave: () => shutdown("self"),
      kick: () => {
        const c = connRef.current;
        if (!c?.open) return;
        c.send({ type: "kick" } satisfies Message);
        connRef.current = null;
        // Tutup setelah pesan sempat sampai, lalu tunggu pemain baru.
        window.setTimeout(() => c.close(), 300);
        later(opponentGone, 400);
      },
    };

    function attach(conn: DataConnection) {
      connRef.current = conn;
      // Tampilkan kemajuan WebRTC supaya kegagalan NAT terlihat jelas di log.
      const pc = conn.peerConnection;
      pc?.addEventListener("iceconnectionstatechange", () => {
        if (disposed || connRef.current !== conn) return;
        const st = pc.iceConnectionState;
        if (st === "checking") note("Mencari jalur jaringan ke lawan…");
        else if (st === "failed")
          note(
            hasTurnServer
              ? "Jalur jaringan gagal dibuat, termasuk lewat TURN server."
              : "Jalur langsung diblokir jaringan (NAT/firewall). Pasang TURN server (VITE_TURN_*).",
          );
      });
      conn.on("data", (raw) => {
        lastSeen = Date.now();
        handle(raw as Message, conn);
      });
      conn.on("open", () => {
        lastSeen = Date.now();
      });
      conn.on("close", () => onLost(conn));
      conn.on("error", () => onLost(conn));
    }

    // ---------- Pembuat kode (Pemain 1) ----------

    let claimAttempts = 0;

    function startAsHost() {
      if (disposed) return;
      const id = roomPeerId(s.code);
      note(`Membuat permainan dengan kode ${s.code}…`);
      const p = new Peer(id, PEER_OPTIONS);
      peer = p;
      p.on("open", (id) => {
        claimAttempts = 0;
        note(`Kode ${s.code} siap (${id}). Menunggu lawan.`);
        update({ isHost: true, status: "waiting", error: null, myPeerId: id, attempts: 0 });
      });
      p.on("connection", (conn) => {
        const who = (conn.metadata as { name?: string; device?: string } | undefined) ?? {};
        const current = connRef.current;
        if (current && !(current.open && s.status === "connected")) {
          // Percobaan sebelumnya belum pernah tersambung (mis. macet karena NAT):
          // jangan dianggap lawan, ganti dengan percobaan yang baru.
          connRef.current = null;
          current.close();
          note("Percobaan sebelumnya belum tersambung, diganti dengan yang baru.");
        }
        if (connRef.current) {
          // Sudah ada dua pemain.
          note(`Orang ketiga${who.name ? ` ${who.name}` : ""} (${who.device ?? conn.peer}) mencoba masuk, ditolak.`);
          conn.on("open", () => {
            conn.send({
              type: "full",
              players: [
                { name: myName, device: myDevice, peerId: id },
                {
                  name: s.opponentName ?? "?",
                  device: s.opponentDevice ?? undefined,
                  peerId: s.opponentPeerId ?? undefined,
                },
              ],
            } satisfies Message);
            setTimeout(() => conn.close(), 500);
          });
          return;
        }
        note(`${who.name ?? "Seseorang"} (${who.device ?? conn.peer}) mencoba menyambung…`);
        attach(conn);
        // Saluran tidak terbuka dalam batas waktu: lepaskan supaya tidak memblokir percobaan berikutnya.
        later(() => {
          if (conn.open || connRef.current !== conn) return;
          connRef.current = null;
          conn.close();
          note(`Gagal membuka saluran dengan ${who.name ?? "lawan"}. Menunggu percobaan berikutnya.`);
        }, CONNECT_TIMEOUT_MS + 2_000);
      });
      p.on("disconnected", () => {
        // Putus dari server sinyal saja; koneksi ke lawan masih jalan.
        // Ditunda: destroy() juga memicu event ini sebelum peer ditandai
        // hancur, dan reconnect() di situ membuat ID tetap terpakai.
        setTimeout(() => {
          if (!disposed && peer === p && !p.destroyed) p.reconnect();
        }, 0);
      });
      p.on("error", (err) => {
        if (err.type === "unavailable-id") {
          p.destroy();
          if (!room.resumed) {
            // Kode acak kebetulan sudah dipakai orang lain: ambil kode baru.
            const old = s.code;
            s.code = randomRoomCode();
            onCodeChange?.(s.code);
            note(`Kode ${old} sudah dipakai, ganti ke ${s.code}.`);
            startAsHost();
          } else if (++claimAttempts < MAX_CLAIM_ATTEMPTS) {
            // Setelah refresh, ID lama kadang masih tercatat sebentar di server.
            note(`Kode ${s.code} masih tercatat dari sesi sebelumnya, mencoba lagi…`);
            update({ status: "starting", attempts: claimAttempts });
            later(startAsHost, CLAIM_RETRY_MS);
          } else {
            update({
              status: "failed",
              error: `Kode ${s.code} masih dipakai tab/perangkat lain. Buat kode baru.`,
            });
          }
        } else if (!connRef.current) {
          note(`Error: ${err.message}`);
          update({ status: "failed", error: err.message });
        }
      });
    }

    // ---------- Yang gabung (Pemain 2) ----------

    function startAsGuest() {
      if (disposed) return;
      const p = new Peer(PEER_OPTIONS);
      peer = p;
      p.on("open", (id) => {
        update({ isHost: false, myPeerId: id });
        connectToHost();
      });
      p.on("disconnected", () => {
        setTimeout(() => {
          if (!disposed && peer === p && !p.destroyed) p.reconnect();
        }, 0);
      });
      p.on("error", (err) => {
        if (err.type === "peer-unavailable") {
          const c = connRef.current;
          if (c && !c.open) {
            connRef.current = null;
            c.close();
            retryConnect("missing");
          }
        } else if (!connRef.current?.open) {
          note(`Error: ${err.message}`);
          update({ status: "failed", error: err.message });
        }
      });
    }

    function connectToHost() {
      const p = peer;
      if (disposed || !p || p.destroyed) return;
      const target = roomPeerId(s.code);
      note(`Menyambung ke kode ${s.code} (percobaan ${s.attempts + 1}/${MAX_CONNECT_ATTEMPTS})…`);
      update({ status: "connecting", error: null });
      const conn = p.connect(target, { reliable: true, metadata: { name: myName, device: myDevice } });
      attach(conn);
      const timeout = later(() => {
        if (conn.open || connRef.current !== conn) return;
        // Pembuat kode terdaftar tapi tidak menjawab (mis. tab tertidur di HP).
        connRef.current = null;
        conn.close();
        retryConnect("timeout");
      }, CONNECT_TIMEOUT_MS);
      conn.on("open", () => {
        clearTimeout(timeout);
        timers.delete(timeout);
        note("Saluran terbuka, berkenalan…");
        conn.send({ type: "hello", name: myName, device: myDevice } satisfies Message);
      });
    }

    function retryConnect(reason: "missing" | "timeout") {
      if (disposed) return;
      const attempts = s.attempts + 1;
      if (reason === "missing" && !everConnected && !room.resumed) {
        note(`Kode ${s.code} tidak ditemukan.`);
        update({ status: "notfound", attempts });
        return;
      }
      note(
        reason === "missing"
          ? `Kode ${s.code} belum aktif (pembuatnya mungkin sedang refresh).`
          : `Pembuat kode ${s.code} tidak menjawab dalam ${CONNECT_TIMEOUT_MS / 1000} detik.`,
      );
      if (attempts >= MAX_CONNECT_ATTEMPTS) {
        update({
          status: "failed",
          attempts,
          error: everConnected ? "Pembuat kode sudah keluar." : "Pembuat kode tidak menjawab.",
        });
      } else {
        update({ attempts });
        later(connectToHost, RETRY_MS);
      }
    }

    const heartbeat = window.setInterval(() => {
      const c = connRef.current;
      if (!c?.open) return;
      if (Date.now() - lastSeen > PEER_TIMEOUT_MS) onLost(c);
      else c.send({ type: "ping" } satisfies Message);
    }, HEARTBEAT_MS);

    // Detak jam: perbarui tampilan dan cek waktu habis.
    let lastClockText = "";
    const clockTick = window.setInterval(() => {
      if (!clockRunning()) return;
      const turn = chess.turn() as Color;
      const left = remaining(turn);
      // Pemain yang jamnya jalan menyatakan dirinya kalah waktu. Kalau dia
      // diam saja (lag / tab tertidur), lawan menyatakannya setelah toleransi.
      if (left <= 0 && (turn === s.myColor || left <= -FLAG_GRACE_MS)) {
        pauseClock();
        s.clock![turn] = 0;
        const end: ManualEnd = { reason: "timeout", by: turn, draw: !hasMatingMaterial(chess, opposite(turn)) };
        send({ type: "end", end, clock: s.clock });
        applyEnd(end, s.clock);
        return;
      }
      const text = formatClock(left);
      if (text !== lastClockText) {
        lastClockText = text;
        rerender();
      }
    }, CLOCK_TICK_MS);

    // Tab / browser ditutup (atau di-refresh): beri tahu lawan bahwa sesi saya berakhir.
    const onUnload = () => {
      const c = connRef.current;
      if (c?.open) {
        try {
          c.send({ type: "leave" } satisfies Message);
        } catch {
          /* abaikan */
        }
      }
      c?.close();
      peer?.destroy();
    };
    window.addEventListener("pagehide", onUnload);
    window.addEventListener("beforeunload", onUnload);
    // Halaman dipulihkan dari cache tombol Back: sesi lamanya sudah berakhir.
    const onShow = (e: PageTransitionEvent) => {
      if (e.persisted) location.reload();
    };
    window.addEventListener("pageshow", onShow);

    if (room.role === "host") startAsHost();
    else startAsGuest();

    return () => {
      disposed = true;
      window.removeEventListener("pagehide", onUnload);
      window.removeEventListener("pageshow", onShow);
      window.removeEventListener("beforeunload", onUnload);
      clearInterval(heartbeat);
      clearInterval(clockTick);
      timers.forEach(clearTimeout);
      onUnload();
      connRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myName, room.code, room.role]);

  // ---------- Aksi dari UI ----------

  const connected = s.status === "connected";
  const result = getResult(chess, s.end);
  const canMove = connected && !result && chess.turn() === s.myColor;
  const canChangeTimeControl = connected && (chess.history().length === 0 || !!result);

  const makeMove = useCallback(
    (from: string, to: string, promotionPiece?: string): boolean => {
      if (!canMove || remaining(s.myColor) <= 0) return false;
      const piece = chess.get(from as Square);
      if (!piece || piece.color !== s.myColor) return false;
      const isPromotion = piece.type === "p" && (to[1] === "8" || to[1] === "1");
      const promotion = isPromotion ? promotionPiece || "q" : undefined;

      const wasRunning = clockRunning();
      const myLeft = remaining(s.myColor);
      try {
        chess.move({ from, to, promotion });
      } catch {
        return false;
      }
      if (s.clock && wasRunning) {
        s.clock = { ...s.clock, [s.myColor]: myLeft + findTimeControl(s.tc).increment * 1000 };
      }
      resumeClock();
      s.drawOffer = null;
      send({ type: "move", from, to, promotion, clock: s.clock });
      rerender();
      return true;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [canMove, send],
  );

  const finish = (end: ManualEnd) => {
    pauseClock();
    send({ type: "end", end, clock: s.clock });
    applyEnd(end, s.clock);
  };

  return {
    ...s,
    hostId: roomPeerId(s.code),
    maxAttempts: MAX_CONNECT_ATTEMPTS,
    connectTimeoutMs: CONNECT_TIMEOUT_MS,
    myDevice: deviceLabel(),
    fen: chess.fen(),
    history: chess.history(),
    turn: chess.turn() as Color,
    inCheck: chess.inCheck(),
    checkSquare: chess.inCheck() ? findKing(chess, chess.turn()) : null,
    lastMove: lastMoveOf(chess),
    result,
    canMove,
    canChangeTimeControl,
    timeLeft: s.clock ? { w: remaining("w"), b: remaining("b") } : null,
    clockRunning: clockRunning(),
    makeMove,
    resign: () => {
      if (connected && !result) finish({ reason: "resign", by: s.myColor, draw: false });
    },
    offerDraw: () => {
      if (!connected || result || s.drawOffer) return;
      send({ type: "draw-offer" });
      update({ drawOffer: "sent" });
    },
    acceptDraw: () => {
      if (s.drawOffer === "received" && !result) finish({ reason: "agreement", by: null, draw: true });
    },
    declineDraw: () => {
      send({ type: "draw-decline" });
      update({ drawOffer: null });
    },
    setTimeControl: (tc: string) => {
      if (!canChangeTimeControl) return;
      send({ type: "settings", tc });
      applySettings(tc);
    },
    newGame: () => {
      send({ type: "new-game" });
      applyNewGame();
    },
    /** Akhiri sesi saya sendiri. */
    leaveSession: () => actions.current.leave(),
    /** Akhiri sesi lawan supaya tempatnya bisa dipakai orang lain. */
    kickOpponent: () => actions.current.kick(),
  };
}

function getResult(chess: Chess, end: ManualEnd | null): GameResult | null {
  if (end) return { reason: end.reason, by: end.by, winner: end.draw || !end.by ? null : opposite(end.by) };
  if (chess.isCheckmate()) return { reason: "checkmate", by: null, winner: opposite(chess.turn()) };
  if (chess.isStalemate()) return { reason: "stalemate", by: null, winner: null };
  if (chess.isThreefoldRepetition()) return { reason: "repetition", by: null, winner: null };
  if (chess.isInsufficientMaterial()) return { reason: "insufficient", by: null, winner: null };
  if (chess.isDraw()) return { reason: "fifty", by: null, winner: null };
  return null;
}

/**
 * Aturan FIDE: kalau waktu seorang pemain habis tapi lawannya tidak punya
 * bahan untuk skakmat (hanya raja, atau raja + satu gajah/kuda), hasilnya remis.
 */
function hasMatingMaterial(chess: Chess, color: Color): boolean {
  let minors = 0;
  for (const row of chess.board()) {
    for (const sq of row) {
      if (!sq || sq.color !== color || sq.type === "k") continue;
      if (sq.type === "b" || sq.type === "n") minors++;
      else return true; // pion, benteng, atau menteri
    }
  }
  return minors >= 2;
}

function lastMoveOf(chess: Chess) {
  const verbose = chess.history({ verbose: true });
  const last = verbose[verbose.length - 1];
  return last ? { from: last.from, to: last.to } : null;
}

function findKing(chess: Chess, color: Color): string | null {
  for (const row of chess.board()) {
    for (const sq of row) {
      if (sq && sq.type === "k" && sq.color === color) return sq.square;
    }
  }
  return null;
}
