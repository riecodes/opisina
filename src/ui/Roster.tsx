import type { Session } from '../types';
import { STATE_LABEL } from '../theme';

interface Props {
  sessions: Session[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
}

// Every session as a button: the keyboard and screen reader way into what the 3D scene shows.
export default function Roster({ sessions, selectedId, onSelect }: Props) {
  if (!sessions.length) return null;
  return (
    <nav className="roster" aria-label="Sessions">
      {sessions.map((s) => (
        <button
          key={s.id}
          className="chip"
          data-state={s.state}
          aria-pressed={s.id === selectedId}
          title={s.title || undefined}
          onClick={() => onSelect(s.id === selectedId ? null : s.id)}
        >
          <span className="dot" aria-hidden="true" />
          {s.name}
          <span className="sr">
            , {STATE_LABEL[s.state]}
            {s.orch ? ', orchestrator' : ''}
          </span>
        </button>
      ))}
    </nav>
  );
}
