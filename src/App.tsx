import { useState } from "react";
import NameForm from "./components/NameForm";
import Lobby from "./components/Lobby";
import Game from "./components/Game";
import { isRoomCode, randomRoomCode, type Room } from "./lib/useGame";

const NAME_KEY = "catur-berdua:name";
/** Permainan yang sedang berjalan di tab ini, supaya refresh tidak kembali ke lobi. */
const ROOM_KEY = "catur-berdua:room";

function read(storage: () => Storage, key: string): string | null {
  try {
    return storage().getItem(key);
  } catch {
    return null;
  }
}
function write(storage: () => Storage, key: string, value: string | null) {
  try {
    if (value === null) storage().removeItem(key);
    else storage().setItem(key, value);
  } catch {
    /* abaikan */
  }
}
const local = () => localStorage;
const session = () => sessionStorage;

function readRoom(): Room | null {
  try {
    const r = JSON.parse(read(session, ROOM_KEY) ?? "null") as Room | null;
    if (r && isRoomCode(r.code) && (r.role === "host" || r.role === "guest")) return { ...r, resumed: true };
  } catch {
    /* abaikan */
  }
  return null;
}

/** Kode dari link undangan (?kode=1234), lalu dihapus dari alamat. */
function readInviteCode(): string {
  const params = new URLSearchParams(location.search);
  const code = params.get("kode") ?? "";
  if (params.has("kode")) {
    params.delete("kode");
    const q = params.toString();
    history.replaceState(null, "", location.pathname + (q ? `?${q}` : "") + location.hash);
  }
  return isRoomCode(code) ? code : "";
}

export default function App() {
  const [savedName] = useState(() => read(local, NAME_KEY) ?? "");
  const [inviteCode] = useState(readInviteCode);
  const [room, setRoomState] = useState<Room | null>(readRoom);
  // Kalau sedang di tengah permainan (refresh), nama tersimpan langsung dipakai.
  const [name, setName] = useState<string | null>(() => (room && savedName ? savedName : null));
  /** Dinaikkan untuk menyambung ulang dengan kode yang sama. */
  const [attempt, setAttempt] = useState(0);

  const setRoom = (r: Room | null) => {
    setRoomState(r);
    write(session, ROOM_KEY, r ? JSON.stringify({ code: r.code, role: r.role }) : null);
  };

  const start = (n: string) => {
    write(local, NAME_KEY, n);
    setName(n);
  };

  let content;
  if (!name) {
    content = <NameForm initial={savedName} onSubmit={start} />;
  } else if (!room) {
    content = (
      <Lobby
        name={name}
        initialCode={inviteCode}
        onCreate={() => setRoom({ code: randomRoomCode(), role: "host" })}
        onJoin={(code) => setRoom({ code, role: "guest" })}
        onChangeName={() => setName(null)}
      />
    );
  } else {
    content = (
      <Game
        key={`${room.role}-${room.code}-${attempt}`}
        name={name}
        room={room}
        onCodeChange={(code) => write(session, ROOM_KEY, JSON.stringify({ code, role: room.role }))}
        onRetry={() => {
          // Kode bisa sudah berganti (bentrok), jadi ambil dari penyimpanan.
          setRoom({ ...(readRoom() ?? room), resumed: true });
          setAttempt((a) => a + 1);
        }}
        onExit={() => setRoom(null)}
      />
    );
  }

  return (
    <main className="app">
      <header className="app-header">
        <h1>♞ Catur Berdua</h1>
      </header>
      {content}
    </main>
  );
}
