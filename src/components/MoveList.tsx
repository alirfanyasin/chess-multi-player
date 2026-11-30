import { useEffect, useRef } from "react";

export default function MoveList({ history }: { history: string[] }) {
  const ref = useRef<HTMLOListElement>(null);
  useEffect(() => {
    ref.current?.scrollTo({ top: ref.current.scrollHeight });
  }, [history.length]);

  const rows: [string, string | undefined][] = [];
  for (let i = 0; i < history.length; i += 2) rows.push([history[i], history[i + 1]]);

  return (
    <div className="card moves">
      <h2>Langkah</h2>
      {rows.length === 0 ? (
        <p className="hint">Belum ada langkah.</p>
      ) : (
        <ol ref={ref}>
          {rows.map(([w, b], i) => (
            <li key={i}>
              <span className="num">{i + 1}.</span>
              <span>{w}</span>
              <span>{b ?? ""}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
