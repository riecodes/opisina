import { useEffect, useState } from 'react';
import type { Session } from '../types';
import { STATE_LABEL } from '../theme';
import { ago } from './ago';

function useNow(ms = 1000) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(timer);
  }, [ms]);
  return now;
}

export default function Panel({ session: s, onClose }: { session: Session; onClose: () => void }) {
  const now = useNow();
  return (
    <aside className="panel" aria-label={`Session ${s.name}`}>
      <button className="close" onClick={onClose} aria-label="Close">
        <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
          <path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      </button>

      <h2>
        {s.name}
        {s.orch && <span className="tag">orchestrator</span>}
      </h2>
      {s.title && <p className="title">{s.title}</p>}

      <p className="pill" data-state={s.state}>
        <span className="dot" aria-hidden="true" />
        {STATE_LABEL[s.state]}
        {s.waitingFor && `: ${s.waitingFor}`} · {ago(s.since, now)}
      </p>

      <dl>
        <dt>Folder</dt>
        <dd className="mono">{s.cwd}</dd>
        <dt>Open for</dt>
        <dd>{ago(s.startedAt, now)}</dd>
      </dl>

      <h3>Last prompt</h3>
      <p className="quote">{s.prompt || 'Nothing typed yet.'}</p>
      <h3>Last reply</h3>
      <p className="quote reply">{s.reply || 'No reply yet.'}</p>
    </aside>
  );
}
