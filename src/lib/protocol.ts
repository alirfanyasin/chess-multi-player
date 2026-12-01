export type Color = "w" | "b";

/** Sisa waktu tiap pemain dalam milidetik. */
export type Clock = { w: number; b: number };

/** Akhir permainan yang tidak terbaca dari posisi papan. */
export type ManualEnd = {
  reason: "resign" | "timeout" | "agreement";
  /** Siapa yang menyerah / kehabisan waktu (null untuk remis disepakati). */
  by: Color | null;
  draw: boolean;
};

/** Seluruh state permainan, dipakai saat (re)connect. */
export type Snapshot = {
  pgn: string;
  /** ID kontrol waktu, lihat timeControl.ts. */
  tc: string;
  clock: Clock | null;
  end: ManualEnd | null;
};

/** Identitas sebuah koneksi, ditampilkan supaya tab yang "nyangkut" mudah dikenali. */
export type PeerInfo = {
  name: string;
  /** Perangkat & browser, mis. "HP Android · Chrome". */
  device?: string;
  /** ID koneksi PeerJS. */
  peerId?: string;
};

/** Pesan yang dikirim antar browser lewat WebRTC DataChannel. */
export type Message =
  // P2 → P1: perkenalan. Setiap sesi baru selalu mulai dari papan awal.
  | { type: "hello"; name: string; device?: string }
  // P1 → P2: nama P1, warna P2, dan state permainan saat ini.
  | { type: "welcome"; name: string; device?: string; yourColor: Color; game: Snapshot }
  // P1 → orang ketiga: permainan sudah penuh, beserta siapa saja yang sedang main.
  | { type: "full"; players?: PeerInfo[] }
  // Langkah + sisa waktu kedua pemain setelah langkah (sudah termasuk increment).
  | { type: "move"; from: string; to: string; promotion?: string; clock: Clock | null }
  // Ganti kontrol waktu (hanya sebelum langkah pertama atau setelah selesai).
  | { type: "settings"; tc: string }
  // Menyerah, waktu habis, atau remis disepakati.
  | { type: "end"; end: ManualEnd; clock: Clock | null }
  | { type: "draw-offer" }
  | { type: "draw-decline" }
  | { type: "new-game" }
  // Saya mengakhiri sesi saya sendiri (tombol keluar / tab ditutup).
  | { type: "leave" }
  // Lawan mengakhiri sesi saya: saya harus keluar dan tidak menyambung ulang.
  | { type: "kick" }
  // Detak jantung untuk mendeteksi lawan yang terputus.
  | { type: "ping" };

export const opposite = (c: Color): Color => (c === "w" ? "b" : "w");
