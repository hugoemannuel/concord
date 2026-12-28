import type { PresenceStatus } from '../../features/friends/lib/presenceStatus'

const DOT = 'M5 0a5 5 0 1 0 0 10a5 5 0 1 0 0-10z'
/** Anel: a bolinha com um furo de raio 2,5. */
const RING = `${DOT}M5 2.5a2.5 2.5 0 1 1 0 5a2.5 2.5 0 1 1 0-5z`

/**
 * O desenho de cada status, já recortado na forma (furo por evenodd). Com <mask> o
 * navegador criava duas camadas de tela por pessoa visível, e cada quadro da lista de
 * membros pagava por todas elas.
 */
export const STATUS_SHAPE: Record<PresenceStatus, string> = {
  online: DOT,
  // Lua: a bolinha menos um círculo de raio 3,75 em (2,5; 2,5). Os pontos são onde os dois se cruzam.
  idle: 'M5.303.009A5 5 0 1 1 .009 5.303A3.75 3.75 0 0 0 5.303.009z',
  dnd: `${DOT}M3 4h4a1 1 0 0 1 0 2h-4a1 1 0 0 1 0-2z`,
  invisible: RING,
  offline: RING
}
