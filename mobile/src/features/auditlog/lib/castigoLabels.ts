// Cópia de durationLabel e castigoEffectsLabel de frontend/src/renderer/src/features/castigo/lib/castigoCopy.ts (os
// textos do castigo que o registro de auditoria mostra): mantenha iguais.

const DURATION_LABELS: Record<number, string> = {
  60: '1 min',
  300: '5 min',
  600: '10 min',
  1800: '30 min',
  3600: '1 hora'
}

const EFFECT_LABELS: Record<string, string> = { speak: 'Falar', connect: 'Entrar na call', listen: 'Escutar' }

export function durationLabel(seconds: number): string {
  return DURATION_LABELS[seconds] ?? `${Math.round(seconds / 60)} min`
}

/** "speak,listen" (como o registro de auditoria guarda) em "Falar, Escutar". */
export function castigoEffectsLabel(names: string): string {
  return names
    .split(',')
    .filter((n) => n in EFFECT_LABELS)
    .map((n) => EFFECT_LABELS[n])
    .join(', ')
}
