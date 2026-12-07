import { useEffect, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { OrthographicCamera, Vector3 } from 'three';
import type { Session } from '../types';
import { PAPER } from '../theme';
import Desk from './Desk';
import Room from './Room';
import { LabelScale } from './Worker';
import { ORCH_DESK, ROOM, assignSlots, deskCount, deskXZ, roomFront } from './layout';

export interface OfficeProps {
  sessions: Session[];
  /** Free desks are taken by idle staff, at most this many. */
  staff: number;
  selectedId: string | null;
  /** Called with a session id when its desk is clicked, or null when the floor is clicked. */
  onSelect: (id: string | null) => void;
}

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
const ISO = new Vector3(1, 0.9, 1).normalize(); // camera direction: from the front-right, looking down
const PANEL = 360; // the page panel covers this much of the right side on wide screens

/**
 * Frames the whole room in view. On wide screens the zoom leaves room for the panel, and the
 * view slides left while the panel is open, so the panel never covers a desk.
 */
function Fit({ front, panel }: { front: number; panel: boolean }) {
  const shift = useRef(0); // how far the view is slid, in pixels
  const camera = useThree((s) => s.camera) as OrthographicCamera;
  const { width, height } = useThree((s) => s.size);
  const controls = useThree((s) => s.controls) as unknown as {
    target: Vector3;
    minZoom: number;
    maxZoom: number;
    update(): void;
  } | null;
  const invalidate = useThree((s) => s.invalidate);

  useEffect(() => {
    const c = new Vector3((ROOM.left + ROOM.right) / 2, ROOM.top / 2, (ROOM.back + front) / 2);
    camera.position.copy(c).addScaledVector(ISO, 60);
    camera.lookAt(c);
    camera.updateMatrixWorld();

    // Project the room's corners on the screen axes; the largest extent sets the zoom.
    const right = new Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
    const up = new Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
    let mx = 0;
    let my = 0;
    for (const x of [ROOM.left, ROOM.right]) for (const y of [0, ROOM.top]) for (const z of [ROOM.back, front]) {
      const d = new Vector3(x, y, z).sub(c);
      mx = Math.max(mx, Math.abs(d.dot(right)));
      my = Math.max(my, Math.abs(d.dot(up)));
    }
    const reserve = width >= 960 ? PANEL : 0;
    // Zoom is in pixels per unit: the frustum is the canvas size in pixels, set by R3F.
    camera.zoom = Math.min((width - reserve) / 2 / mx, height / 2 / my) * 0.92;
    camera.setViewOffset(width, height, shift.current, 0, width, height);
    camera.updateProjectionMatrix();

    if (controls) {
      controls.target.copy(c);
      controls.minZoom = camera.zoom * 0.6;
      controls.maxZoom = camera.zoom * 3;
      controls.update();
    }
    invalidate();
  }, [camera, controls, front, width, height, invalidate]);

  // Ease the slide; with reduced motion it lands in one step.
  useFrame(() => {
    const target = panel && width >= 960 ? PANEL / 2 : 0;
    const d = target - shift.current;
    if (d === 0) return;
    shift.current = reduced.matches || Math.abs(d) < 0.5 ? target : shift.current + d * 0.25;
    camera.setViewOffset(width, height, shift.current, 0, width, height);
    camera.updateProjectionMatrix();
  });
  return null;
}

/**
 * Drives the frames. Normal motion: at most one render every 33 ms (30 fps), none while the
 * tab is hidden. Reduced motion: render only when the data or the selection changes.
 */
function Driver({ sessions, selectedId }: { sessions: Session[]; selectedId: string | null }) {
  const invalidate = useThree((s) => s.invalidate);

  useEffect(() => {
    if (reduced.matches && !document.hidden) invalidate();
  }, [sessions, selectedId, invalidate]);

  useEffect(() => {
    if (reduced.matches) return;
    let raf = 0;
    let last = 0;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (document.hidden || now - last < 33) return;
      last = now;
      invalidate();
    };
    raf = requestAnimationFrame(tick);
    const onVisible = () => {
      if (!document.hidden) invalidate();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [invalidate]);
  return null;
}

export default function Office({ sessions, staff, selectedId, onSelect }: OfficeProps) {
  // Slots are kept across renders so a session keeps its desk while others come and go.
  const slots = useRef(new Map<string, number>());
  const labels = useRef<HTMLDivElement>(null);
  const workers = sessions.filter((s) => !s.orch);
  slots.current = assignSlots(slots.current, workers.map((s) => s.id));

  const desks = deskCount(slots.current);
  const seats: (Session | null)[] = Array.from({ length: desks }, () => null);
  for (const s of workers) seats[slots.current.get(s.id)!] = s;
  // Staff sit at the free desks, lowest first. A new session takes the lowest free slot too,
  // so it takes its desk from a staff member.
  let free = staff;
  const staffed = seats.map((s) => !s && free-- > 0);
  const orch = sessions.find((s) => s.orch) ?? null;
  const front = roomFront(desks);

  return (
    <div className="office" style={{ position: 'relative', width: '100%', height: '100%' }}>
      <Canvas
        frameloop="demand"
        dpr={[1, 1.5]}
        flat // no tone mapping: the palette shows as written
        orthographic
        camera={{ near: 0.1, far: 300 }}
        onPointerMissed={() => onSelect(null)}
      >
        <LabelScale.Provider value={desks > 12 ? 0.8 : 1}>
          <color attach="background" args={[PAPER]} />
          <ambientLight intensity={1.9} />
          <directionalLight position={[6, 12, 8]} intensity={1.5} />
          <Fit front={front} panel={selectedId !== null} />
          <Driver sessions={sessions} selectedId={selectedId} />
          <Room front={front} />

          {seats.map((s, i) => {
            const [x, z] = deskXZ(i);
            return (
              <Desk key={i} position={[x, 0, z]} session={s} staff={staffed[i] ? `staff-${i}` : undefined} selected={s?.id === selectedId} onSelect={onSelect} labels={labels} />
            );
          })}
          <Desk position={ORCH_DESK} big session={orch} selected={orch?.id === selectedId} onSelect={onSelect} labels={labels} />

          <OrbitControls
            makeDefault
            enablePan={false}
            minPolarAngle={0.3}
            maxPolarAngle={1.25}
            minAzimuthAngle={Math.PI / 4 - 0.7}
            maxAzimuthAngle={Math.PI / 4 + 0.7}
          />
        </LabelScale.Provider>
      </Canvas>
      {/* Name and bubble labels mount here, outside the canvas, so they stay above it. */}
      <div ref={labels} style={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'hidden' }} />
    </div>
  );
}
