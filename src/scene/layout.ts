// Pure layout helpers for the office: desk slots, desk positions and the room's size.
// Units are scene units, about one metre per unit.

export const COLS = 4; // desks per row
export const MIN_DESKS = 8; // always show at least this many desks
export const COL_X = 2.6; // spacing between desks in a row
export const ROW_Z = 3.0; // spacing between rows, front to back

// The room: back wall at BACK_Z, left wall at LEFT_X, the manager's office on the right.
export const ROOM = { left: -7, right: 11, back: -3, top: 3.2 };
export const OFFICE = { x0: 6, z1: 2.5 }; // manager's office: glass on its left (x0) and front (z1)
export const ORCH_DESK: [number, number, number] = [8.5, 0, 0.3];

/**
 * Keeps each session in its slot. Sessions that are still here keep their slot; new ones
 * take the lowest free slot; slots of sessions that left are freed for the next new one.
 */
export function assignSlots(prev: Map<string, number>, ids: string[]): Map<string, number> {
  const next = new Map<string, number>();
  const taken = new Set<number>();
  for (const id of ids) {
    const slot = prev.get(id);
    if (slot !== undefined) {
      next.set(id, slot);
      taken.add(slot);
    }
  }
  let slot = 0;
  for (const id of ids) {
    if (next.has(id)) continue;
    while (taken.has(slot)) slot++;
    next.set(id, slot);
    taken.add(slot);
  }
  return next;
}

/** Desks to draw: at least MIN_DESKS, and always whole rows. */
export function deskCount(slots: Map<string, number>): number {
  let top = -1;
  for (const s of slots.values()) top = Math.max(top, s);
  return Math.max(MIN_DESKS, Math.ceil((top + 1) / COLS) * COLS);
}

/** Floor position of a desk slot: rows grow toward the camera, so the back wall never moves. */
export function deskXZ(slot: number): [number, number] {
  return [((slot % COLS) - (COLS - 1) / 2) * COL_X, Math.floor(slot / COLS) * ROW_Z];
}

/** Z of the front edge of the floor for a given desk count. */
export function roomFront(desks: number): number {
  return (desks / COLS - 1) * ROW_Z + 2.5;
}

/** Stable 32-bit hash of a session id, used to pick colors and poses. */
export function hashId(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return h >>> 0;
}
