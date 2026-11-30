import type { Clock } from "./protocol";

export type TimeControl = {
  id: string;
  label: string;
  /** Waktu awal per pemain (menit). */
  minutes: number;
  /** Tambahan waktu per langkah (detik), sistem Fischer. */
  increment: number;
};

export const NO_CLOCK = "none";

export const TIME_CONTROLS: TimeControl[] = [
  { id: NO_CLOCK, label: "Tanpa waktu", minutes: 0, increment: 0 },
  { id: "1+0", label: "Bullet · 1 menit", minutes: 1, increment: 0 },
  { id: "3+2", label: "Blitz · 3 menit + 2 detik", minutes: 3, increment: 2 },
  { id: "5+0", label: "Blitz · 5 menit", minutes: 5, increment: 0 },
  { id: "10+0", label: "Rapid · 10 menit", minutes: 10, increment: 0 },
  { id: "15+10", label: "Rapid · 15 menit + 10 detik", minutes: 15, increment: 10 },
  { id: "30+0", label: "Klasik · 30 menit", minutes: 30, increment: 0 },
];

export const findTimeControl = (id: string): TimeControl =>
  TIME_CONTROLS.find((t) => t.id === id) ?? TIME_CONTROLS[0];

export function initialClock(id: string): Clock | null {
  const tc = findTimeControl(id);
  if (tc.id === NO_CLOCK) return null;
  const ms = tc.minutes * 60_000;
  return { w: ms, b: ms };
}

/** 5:00, 0:42, lalu 0:09.4 saat di bawah 10 detik. */
export function formatClock(ms: number): string {
  const t = Math.max(0, ms);
  if (t < 10_000) return `0:0${(Math.floor(t / 100) / 10).toFixed(1)}`;
  const secs = Math.floor(t / 1000);
  return `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`;
}
