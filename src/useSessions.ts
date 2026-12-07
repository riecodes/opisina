import { useEffect, useState } from 'react';
import type { Snapshot } from './types';

/** The live office from the server's /events stream. `snapshot` is null until the first message. */
export function useSessions() {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    const es = new EventSource('/events'); // reconnects on its own
    es.onopen = () => setConnected(true);
    es.onerror = () => setConnected(false);
    es.onmessage = (e) => setSnapshot(JSON.parse(e.data));
    return () => es.close();
  }, []);

  return { snapshot, connected };
}
