import type { Session } from '../types';
import { G, M } from './parts';
import Worker from './Worker';

// One desk with its chair, monitor and, when a session sits here, its worker.
// Local +z is the chair side; the monitor screen faces it. Desk scale 1.25 is the manager's desk.

interface DeskProps {
  position: [number, number, number];
  big?: boolean;
  session: Session | null;
  /** Set on a free desk that a staff member keeps warm; the value picks their looks. */
  staff?: string;
  selected: boolean;
  onSelect: (id: string | null) => void;
  /** Where the name labels mount (an overlay div over the canvas). */
  labels: React.RefObject<HTMLDivElement | null>;
}

export default function Desk({ position, big, session, staff, selected, onSelect, labels }: DeskProps) {
  const who = session?.id ?? staff;
  return (
    <group position={position} scale={big ? 1.25 : 1}>
      <mesh geometry={G.disc} material={M.blob} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0.2]} scale={[1.2, 1, 1]} />
      <mesh geometry={G.box} material={M.wood} position={[0, 0.75, 0]} scale={[1.6, 0.08, 0.9]} />
      <mesh geometry={G.box} material={M.wood} position={[-0.75, 0.37, 0]} scale={[0.06, 0.74, 0.8]} />
      <mesh geometry={G.box} material={M.wood} position={[0.75, 0.37, 0]} scale={[0.06, 0.74, 0.8]} />

      {/* Monitor: the screen color is the state; staff count as idle, and an empty desk has a dark one. */}
      <mesh geometry={G.box} material={M.dark} position={[0, 0.8, -0.15]} scale={[0.36, 0.02, 0.22]} />
      <mesh geometry={G.box} material={M.dark} position={[0, 0.95, -0.15]} scale={[0.06, 0.3, 0.06]} />
      <mesh geometry={G.box} material={M.dark} position={[0, 1.25, -0.15]} scale={[0.74, 0.46, 0.05]} />
      <mesh geometry={G.plane} material={session ? M.screen[session.state] : staff ? M.screen.idle : M.screen.empty} position={[0, 1.25, -0.122]} scale={[0.66, 0.38, 1]} />
      <mesh geometry={G.box} material={M.keys} position={[0, 0.82, 0.18]} scale={[0.5, 0.03, 0.16]} />
      <mesh geometry={G.cyl} material={M.mug} position={[0.42, 0.85, 0.2]} scale={[0.05, 0.09, 0.05]} />

      {/* Chair, always there, with the worker in it when a session or a staff member sits here */}
      <mesh geometry={G.box} material={M.chair} position={[0, 0.52, 0.95]} scale={[0.56, 0.07, 0.56]} />
      <mesh geometry={G.box} material={M.chair} position={[0, 0.88, 1.24]} scale={[0.56, 0.62, 0.07]} />
      <mesh geometry={G.cyl} material={M.metal} position={[0, 0.26, 0.95]} scale={[0.05, 0.46, 0.05]} />
      <mesh geometry={G.cyl} material={M.metal} position={[0, 0.02, 0.95]} scale={[0.28, 0.03, 0.28]} />
      {who && <Worker key={who} id={who} session={session} selected={selected} labels={labels} />}

      {selected && <mesh geometry={G.ring} material={M.ink} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0.2]} />}

      {/* Generous click target over the whole desk and chair; invisible, it only takes the pointer. */}
      <mesh
        geometry={G.box}
        material={M.hit}
        position={[0, 1.1, 0.25]}
        scale={[2, 2.4, 2.6]}
        onClick={(e) => {
          e.stopPropagation();
          onSelect(session ? session.id : null);
        }}
        onPointerOver={(e) => {
          if (!session) return;
          e.stopPropagation();
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          document.body.style.cursor = '';
        }}
      />
    </group>
  );
}
