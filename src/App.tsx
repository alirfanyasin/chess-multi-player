import { useState } from "react";
import NameForm from "./components/NameForm";
import Game from "./components/Game";

const NAME_KEY = "catur-berdua:name";

function readName(): string {
  try {
    return localStorage.getItem(NAME_KEY) ?? "";
  } catch {
    return "";
  }
}

export default function App() {
  const [savedName] = useState(readName);
  const [name, setName] = useState<string | null>(null);

  const start = (n: string) => {
    try {
      localStorage.setItem(NAME_KEY, n);
    } catch {
      /* abaikan */
    }
    setName(n);
  };

  return (
    <main className="app">
      <header className="app-header">
        <h1>♞ Catur Berdua</h1>
      </header>
      {name ? <Game name={name} /> : <NameForm initial={savedName} onSubmit={start} />}
    </main>
  );
}
