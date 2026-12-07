import { createContext, useContext, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import type * as THREE from 'three';
import type { Session, SessionState } from '../types';
import { STATE_COLOR } from '../theme';
import { hashId } from './layout';
import { G, M } from './parts';

// A low-poly person seated at a desk. Local +z is the desk side of the chair; the worker faces -z.

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

// Joint slots in the target and current arrays.
const BODY = 0, HEAD = 1, LU = 2, LUZ = 3, LF = 4, LFZ = 5, RU = 6, RUZ = 7, RF = 8;

/** Writes the pose for a state into `o`. `t` is the clock; a frozen clock holds the pose still. */
function aim(state: SessionState, sipper: boolean, phase: number, t: number, o: Float32Array) {
  if (state === 'busy') {
    // Typing: both arms reach the keys, the forearms tap in turn, the head bobs slightly.
    const tap = Math.sin(t * 9) * 0.12;
    o[BODY] = -0.1;
    o[HEAD] = -0.15 + Math.sin(t * 4.5) * 0.04;
    o[LU] = 1.15; o[LUZ] = -0.1; o[LF] = -0.4 + tap;
    o[RU] = 1.15; o[RUZ] = 0.1; o[RF] = -0.4 - tap;
  } else if (state === 'waiting') {
    // Left arm up and waving, right hand resting on the desk.
    o[BODY] = -0.05;
    o[HEAD] = 0.1;
    o[LU] = 0; o[LUZ] = -2.6; o[LF] = 0; o[LFZ] = 2.6 + Math.sin(t * 7) * 0.35;
    o[RU] = 0.4; o[RUZ] = 0.1; o[RF] = -0.3;
  } else if (sipper) {
    // Idle, sipping: the right hand lifts a mug to the mouth now and then.
    const lift = Math.pow(Math.max(0, Math.sin(t * 0.8 + phase)), 6);
    o[BODY] = -0.05;
    o[HEAD] = -0.1 - lift * 0.1;
    o[LU] = 1.15; o[LUZ] = -0.1; o[LF] = -0.4;
    o[RU] = 1.15 - 0.6 * lift; o[RUZ] = 0.1 - 0.5 * lift; o[RF] = -0.4 + 1.9 * lift;
  } else {
    // Idle, leaning back: hands behind the head.
    o[BODY] = 0.22 + Math.sin(t * 1.2) * 0.01;
    o[HEAD] = 0.25;
    o[LU] = 2.9; o[LUZ] = -0.35; o[LF] = 0.9;
    o[RU] = 2.9; o[RUZ] = 0.35; o[RF] = 0.9;
  }
}

/** Label size, set by Office: smaller when the room is crowded. */
export const LabelScale = createContext(1);

/** Shorten long waiting text to about 28 characters. */
const clip = (s: string) => (s.length > 28 ? s.slice(0, 28).trimEnd() + '...' : s);

interface WorkerProps {
  /** Picks the looks and the idle pose: a session id, or a staff seat. */
  id: string;
  /** Null for staff: someone with no session, always idle, with no name tag. */
  session: Session | null;
  selected: boolean;
  labels: React.RefObject<HTMLDivElement | null>;
}

export default function Worker({ id, session, selected, labels }: WorkerProps) {
  const h = hashId(id);
  const state = session?.state ?? 'idle';
  const sipper = (h & 1) === 1;
  const phase = ((h >>> 1) % 1000) / 1000 * 6.28;
  const shirt = M.shirt[(h >>> 4) % M.shirt.length];
  const hair = M.hair[(h >>> 12) % M.hair.length];
  const labelScale = useContext(LabelScale);

  const body = useRef<THREE.Group>(null!);
  const head = useRef<THREE.Group>(null!);
  const lu = useRef<THREE.Group>(null!);
  const lf = useRef<THREE.Group>(null!);
  const ru = useRef<THREE.Group>(null!);
  const rf = useRef<THREE.Group>(null!);
  const cur = useRef(new Float32Array(9)).current;
  const tgt = useRef(new Float32Array(9)).current;
  const started = useRef(false);

  useFrame((st, dt) => {
    // Reduced motion: the clock stops, so the pose holds still and changes snap instead of easing.
    const still = reduced.matches;
    aim(state, sipper, phase, still ? 0 : st.clock.elapsedTime, tgt);
    const k = still || !started.current ? 1 : Math.min(1, dt * 6); // ease toward the pose
    started.current = true;
    for (let i = 0; i < 9; i++) cur[i] += (tgt[i] - cur[i]) * k;
    body.current.rotation.x = cur[BODY];
    head.current.rotation.x = cur[HEAD];
    lu.current.rotation.set(cur[LU], 0, cur[LUZ]);
    lf.current.rotation.set(cur[LF], 0, cur[LFZ]);
    ru.current.rotation.set(cur[RU], 0, cur[RUZ]);
    rf.current.rotation.set(cur[RF], 0, 0);
  });

  const legs = [-0.13, 0.13];
  return (
    <group position={[0, 0, 0.95]}>
      {legs.map((x) => (
        <group key={x}>
          <mesh geometry={G.box} material={M.pants} position={[x, 0.55, -0.27]} scale={[0.17, 0.14, 0.52]} />
          <mesh geometry={G.box} material={M.pants} position={[x, 0.3, -0.52]} scale={[0.16, 0.56, 0.16]} />
        </group>
      ))}

      <group ref={body} position={[0, 0.55, 0]}>
        <mesh geometry={G.box} material={shirt} position={[0, 0.33, 0]} scale={[0.46, 0.6, 0.28]} />
        <group ref={head} position={[0, 0.7, 0]}>
          <mesh geometry={G.head} material={M.skin} position={[0, 0.2, 0]} />
          <mesh geometry={G.hair} material={hair} position={[0, 0.3, 0.02]} scale={[1.02, 0.55, 1]} />
        </group>
        <group ref={lu} position={[-0.3, 0.58, 0]}>
          <mesh geometry={G.box} material={shirt} position={[0, -0.25, 0]} scale={[0.14, 0.5, 0.14]} />
          <group ref={lf} position={[0, -0.5, 0]}>
            <mesh geometry={G.box} material={M.skin} position={[0, -0.22, 0]} scale={[0.12, 0.45, 0.12]} />
            <mesh geometry={G.box} material={M.skin} position={[0, -0.47, 0]} scale={[0.13, 0.12, 0.13]} />
          </group>
        </group>
        <group ref={ru} position={[0.3, 0.58, 0]}>
          <mesh geometry={G.box} material={shirt} position={[0, -0.25, 0]} scale={[0.14, 0.5, 0.14]} />
          <group ref={rf} position={[0, -0.5, 0]}>
            <mesh geometry={G.box} material={M.skin} position={[0, -0.22, 0]} scale={[0.12, 0.45, 0.12]} />
            <mesh geometry={G.box} material={M.skin} position={[0, -0.47, 0]} scale={[0.13, 0.12, 0.13]} />
          </group>
        </group>
      </group>

      {/* Name above the head; while waiting, the reason in a bubble above the name. Staff have neither. */}
      {session && <Html position={[0, 1.85, 0]} portal={labels as React.RefObject<HTMLElement>} pointerEvents="none">
        <div style={{ transform: `translate(-50%, -100%) scale(${labelScale})`, transformOrigin: '50% 100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5, pointerEvents: 'none' }}>
          {session.state === 'waiting' && (
            <div style={{ background: '#fff', border: `2px solid ${STATE_COLOR.waiting}`, borderRadius: 8, padding: '5px 9px', font: '600 13px/1.2 system-ui, sans-serif', color: '#2b2622', whiteSpace: 'nowrap', boxShadow: '0 2px 6px rgba(0,0,0,.18)' }}>
              {clip(session.waitingFor)}
            </div>
          )}
          <div title={session.title} style={{ background: 'rgba(255,255,255,.92)', border: `2px solid ${selected ? '#2b2622' : 'transparent'}`, borderRadius: 999, padding: '2px 8px', font: '500 12px/1.4 system-ui, sans-serif', color: '#2b2622', whiteSpace: 'nowrap' }}>
            <span style={{ color: STATE_COLOR[session.state] }}>● </span>
            {session.name}
          </div>
        </div>
      </Html>}
    </group>
  );
}
