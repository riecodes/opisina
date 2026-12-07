import type { SessionState } from './types';

// One palette for the 3D scene and the page around it. styles.css mirrors these as CSS variables.
export const STATE_COLOR: Record<SessionState, string> = {
  busy: '#2f9e6e',
  idle: '#8a94a6',
  waiting: '#e8552d',
};

export const STATE_LABEL: Record<SessionState, string> = {
  busy: 'Working',
  idle: 'Idle',
  waiting: 'Needs you',
};

export const PAPER = '#f3ecdf'; // page background, also the scene's clear color
export const INK = '#2b2622';
