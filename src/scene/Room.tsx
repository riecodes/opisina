import type * as THREE from 'three';
import { OFFICE, ROOM } from './layout';
import { G, M } from './parts';

// Static scenery: floor, walls, window, clock, the glass manager's office and a few plants.

function Block({ at, size, m }: { at: [number, number, number]; size: [number, number, number]; m: THREE.Material }) {
  return <mesh geometry={G.box} material={m} position={at} scale={size} />;
}

function Blob({ at, r }: { at: [number, number, number]; r: number }) {
  // A flat dark disc under a thing standing on the floor: cheap grounding, no shadow maps.
  return <mesh geometry={G.disc} material={M.blob} rotation={[-Math.PI / 2, 0, 0]} position={[at[0], 0.01, at[2]]} scale={[r, r, 1]} />;
}

function Plant({ at }: { at: [number, number, number] }) {
  const [x, , z] = at;
  return (
    <group>
      <Blob at={[x, 0, z]} r={0.4} />
      <mesh geometry={G.cyl} material={M.pot} position={[x, 0.18, z]} scale={[0.3, 0.36, 0.3]} />
      <mesh geometry={G.leaf} material={M.leaf} position={[x, 0.75, z]} scale={[0.45, 0.45, 0.45]} />
      <mesh geometry={G.leaf} material={M.leaf} position={[x + 0.2, 0.98, z + 0.1]} scale={[0.28, 0.28, 0.28]} />
    </group>
  );
}

function Cooler({ at }: { at: [number, number, number] }) {
  const [x, , z] = at;
  return (
    <group>
      <Blob at={[x, 0, z]} r={0.45} />
      <Block at={[x, 0.5, z]} size={[0.5, 1, 0.45]} m={M.cooler} />
      <mesh geometry={G.cyl} material={M.bottle} position={[x, 1.2, z]} scale={[0.2, 0.2, 0.2]} />
      <Block at={[x, 0.72, z + 0.24]} size={[0.1, 0.08, 0.06]} m={M.metal} />
    </group>
  );
}

export default function Room({ front }: { front: number }) {
  const { left, right, back, top } = ROOM;
  const depth = front - back;
  const midZ = (front + back) / 2;
  return (
    <group>
      <mesh geometry={G.plane} material={M.floor} rotation={[-Math.PI / 2, 0, 0]} position={[(left + right) / 2, 0, midZ]} scale={[right - left, depth, 1]} />
      {/* Only the back and left walls: the camera sits in front, so walls there would hide the room. */}
      <Block at={[(left + right) / 2, top / 2, back - 0.08]} size={[right - left, top, 0.16]} m={M.wall} />
      <Block at={[left - 0.08, top / 2, midZ]} size={[0.16, top, depth]} m={M.wall} />

      {/* Window and clock on the back wall */}
      <Block at={[-1.8, 2.0, back + 0.01]} size={[2.9, 1.5, 0.04]} m={M.metal} />
      <mesh geometry={G.plane} material={M.window} position={[-1.8, 2.0, back + 0.04]} scale={[2.6, 1.2, 1]} />
      <mesh geometry={G.cyl} material={M.clock} position={[2.8, 2.2, back + 0.06]} rotation={[Math.PI / 2, 0, 0]} scale={[0.42, 0.05, 0.42]} />
      <Block at={[2.8, 2.27, back + 0.1]} size={[0.03, 0.22, 0.02]} m={M.ink} />
      <Block at={[2.9, 2.2, back + 0.1]} size={[0.18, 0.03, 0.02]} m={M.ink} />

      {/* Manager's office: glass on two sides, a carpet and a small rug in front */}
      <mesh geometry={G.plane} material={M.carpet} rotation={[-Math.PI / 2, 0, 0]} position={[(OFFICE.x0 + right) / 2, 0.005, (back + OFFICE.z1) / 2]} scale={[right - OFFICE.x0, OFFICE.z1 - back, 1]} />
      <Block at={[OFFICE.x0, 1.2, (back + OFFICE.z1) / 2]} size={[0.05, 2.4, OFFICE.z1 - back]} m={M.glass} />
      <Block at={[(OFFICE.x0 + right) / 2, 1.2, OFFICE.z1]} size={[right - OFFICE.x0, 2.4, 0.05]} m={M.glass} />
      <Block at={[OFFICE.x0, 1.21, OFFICE.z1]} size={[0.1, 2.42, 0.1]} m={M.ink} />
      <mesh geometry={G.plane} material={M.rug} rotation={[-Math.PI / 2, 0, 0]} position={[8.5, 0.02, 4.3]} scale={[3.6, 2, 1]} />

      <Cooler at={[-6.2, 0, -1.8]} />
      <Plant at={[-6.2, 0, 1.2]} />
      <Plant at={[10.3, 0, -2.2]} />
    </group>
  );
}
