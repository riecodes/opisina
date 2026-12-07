// The shape the server sends and the page draws. server/sessions.mjs and server/demo.mjs build it.

export type SessionState = 'busy' | 'idle' | 'waiting';

export interface Session {
  /** Stable for the life of the session. */
  id: string;
  /** Short session name, e.g. "storefront". */
  name: string;
  /** What it is working on, e.g. "Fix tax rounding at checkout". May be empty. */
  title: string;
  /** Working folder, with the home folder shortened to "~". */
  cwd: string;
  state: SessionState;
  /** What it needs from the user ("approve Bash", "input needed"). Empty unless state is "waiting". */
  waitingFor: string;
  /** When the current state began, ms since epoch. */
  since: number;
  /** When the session started, ms since epoch. */
  startedAt: number;
  /** Last thing the user typed. May be empty. */
  prompt: string;
  /** Last text the session replied with. May be empty. */
  reply: string;
  /** True for the orchestrator: it sits in the manager's office. At most one. */
  orch: boolean;
}

/** One `data:` message on the /events stream: the whole office, every time it changes. */
export interface Snapshot {
  demo: boolean;
  /** Free desks are taken by idle staff, people with no session, at most this many. 0 for none. */
  staff: number;
  sessions: Session[];
}
