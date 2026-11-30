import { useState, type FormEvent } from "react";

type Props = { initial: string; onSubmit: (name: string) => void };

export default function NameForm({ initial, onSubmit }: Props) {
  const [name, setName] = useState(initial);
  const trimmed = name.trim();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (trimmed) onSubmit(trimmed);
  };

  return (
    <form className="card name-form" onSubmit={submit}>
      <label htmlFor="name">Siapa namamu?</label>
      <input
        id="name"
        autoFocus
        maxLength={20}
        placeholder="Username"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <button type="submit" disabled={!trimmed}>
        Main
      </button>
      <p className="hint">Yang masuk duluan main Putih, yang kedua main Hitam.</p>
    </form>
  );
}
