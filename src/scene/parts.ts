import * as THREE from 'three';
import { INK } from '../theme';

// Shared geometry and material, made once at module load. Parts differ by mesh scale and
// position, so the whole office uses a few dozen materials and no per-frame allocations.

// Faceted normals on curved shapes, so Lambert shading reads as low-poly.
function faceted(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const f = g.toNonIndexed();
  f.computeVertexNormals();
  return f;
}

export const G = {
  box: new THREE.BoxGeometry(1, 1, 1), // scale to size
  cyl: faceted(new THREE.CylinderGeometry(1, 1, 1, 7)), // radius 1, height 1
  disc: new THREE.CircleGeometry(1, 16), // flat blobs and rings
  plane: new THREE.PlaneGeometry(1, 1),
  head: faceted(new THREE.IcosahedronGeometry(0.2, 0)),
  hair: faceted(new THREE.DodecahedronGeometry(0.23, 0)),
  leaf: faceted(new THREE.IcosahedronGeometry(1, 0)), // scale to size
  ring: new THREE.RingGeometry(1.32, 1.4, 28),
};

const lambert = (color: string, extra: THREE.MeshLambertMaterialParameters = {}) =>
  new THREE.MeshLambertMaterial({ color, flatShading: true, ...extra });
const unlit = (color: string, extra: THREE.MeshBasicMaterialParameters = {}) =>
  new THREE.MeshBasicMaterial({ color, ...extra });

export const SHIRTS = ['#4f7cac', '#c0584a', '#6b8f5e', '#8c6bb1', '#d19a3a', '#3f8f8f'];
export const HAIRS = ['#2b2118', '#6b4424', '#b8862f', '#1d1d1f', '#9a4f2c'];

export const M = {
  wood: lambert('#c9a06c'),
  metal: lambert('#7d8694'),
  dark: lambert('#2d3138'),
  chair: lambert('#4a5061'),
  keys: lambert('#e6e1d6'),
  mug: lambert('#f4f1ea'),
  skin: lambert('#e0b28c'),
  pants: lambert('#3b4150'),
  wall: lambert('#c3d2c1'),
  floor: lambert('#ead9bb'),
  carpet: lambert('#d9c39c'),
  rug: lambert('#c98f6a'),
  leaf: lambert('#4f9a5a'),
  pot: lambert('#b5673f'),
  cooler: lambert('#eef1f3'),
  bottle: lambert('#8fc3e6'),
  glass: unlit('#bfe6ee', { transparent: true, opacity: 0.28, depthWrite: false }),
  clock: lambert('#fffaf0'),
  blob: unlit('#000000', { transparent: true, opacity: 0.14, depthWrite: false }),
  ink: unlit(INK),
  window: unlit('#bfe3f0'),
  hit: unlit('#000000', { transparent: true, opacity: 0, depthWrite: false, colorWrite: false }),
  // Monitor screens: bright when busy, dim when idle, warm when someone needs you.
  screen: {
    busy: unlit('#8fe0bd'),
    idle: unlit('#4a5160'),
    waiting: unlit('#ffb49a'),
    empty: unlit('#1f232a'),
  },
  shirt: SHIRTS.map((c) => lambert(c)),
  hair: HAIRS.map((c) => lambert(c)),
};
