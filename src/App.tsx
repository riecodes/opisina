import { useEffect, useState } from 'react';
import Office from './scene/Office';
import Panel from './ui/Panel';
import Roster from './ui/Roster';
import { useSessions } from './useSessions';

export default function App() {
  const { snapshot, connected } = useSessions();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const sessions = snapshot?.sessions ?? [];
  // A session that closes takes its panel with it.
  const selected = sessions.find((s) => s.id === selectedId) ?? null;
  const count = (state: string) => sessions.filter((s) => s.state === state).length;
  const waiting = count('waiting');

  // The tab title carries the count, so a background tab still says when someone needs you.
  useEffect(() => {
    document.title = waiting ? `(${waiting}) opisina` : 'opisina';
  }, [waiting]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setSelectedId(null);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="app">
      <div className="stage">
        <Office sessions={sessions} staff={snapshot?.staff ?? 0} selectedId={selected?.id ?? null} onSelect={setSelectedId} />
      </div>

      <header className="hud">
        <h1>opisina</h1>
        {snapshot?.demo && <span className="tag">demo</span>}
        {snapshot && !connected && <span className="tag">reconnecting</span>}
        {sessions.length > 0 && (
          <p aria-live="polite">
            {count('busy')} working · {count('idle')} idle
            {waiting > 0 && (
              <>
                {' · '}
                <strong>{waiting === 1 ? '1 needs you' : `${waiting} need you`}</strong>
              </>
            )}
          </p>
        )}
      </header>

      {snapshot && sessions.length === 0 && (
        <div className="empty">
          <h2>No sessions yet</h2>
          <p>Start Claude Code in a terminal and it takes a desk here.</p>
          <p>
            Want to look around first? Run <code>opisina --demo</code>.
          </p>
        </div>
      )}

      <Roster sessions={sessions} selectedId={selected?.id ?? null} onSelect={setSelectedId} />
      {selected && <Panel session={selected} onClose={() => setSelectedId(null)} />}
    </div>
  );
}
