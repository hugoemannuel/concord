// Notas dos efeitos sonoros sintetizados (WebAudio): o formato de uma nota e os
// atalhos para montar sons (usados em sounds.ts e nos jingles dos marcos).

export interface Note {
  freq: number
  /** início, em segundos */
  at: number
  duration: number
  /** ganho no pico; sem valor, BASE_VOLUME */
  volume?: number
  /** Forma da onda (padrão 'sine'). */
  wave?: OscillatorType
  /** Glissando: a frequência desliza até este valor no fim da nota. */
  slide?: number
}

/** Volume de todos os sons, menos os que pedem outro. */
export const BASE_VOLUME = 0.12

export const tone = (freq: number, at: number, duration = 0.09, volume?: number): Note => ({
  freq,
  at,
  duration,
  ...(volume === undefined ? {} : { volume })
})

/** Nota no volume padrão que desliza de `freq` até `to` (sons de transmissão). */
export const sweep = (freq: number, to: number, at: number, duration: number): Note => ({
  ...tone(freq, at, duration),
  slide: to
})

export const noteVolume = (note: Note): number => note.volume ?? BASE_VOLUME

/**
 * Nota dos sons de nível: `share` é a fração do BASE_VOLUME, mais baixa que
 * os sons de interface, para não passar das vozes.
 */
export const soft = (
  freq: number,
  at: number,
  duration: number,
  share: number,
  wave: OscillatorType = 'sine'
): Note => ({ freq, at, duration, volume: BASE_VOLUME * share, wave })

/** Nota de nível com glissando de `freq` até `to`. */
export const glide = (
  freq: number,
  to: number,
  at: number,
  duration: number,
  share: number,
  wave: OscillatorType = 'sine'
): Note => ({ ...soft(freq, at, duration, share, wave), slide: to })

/** Várias notas ao mesmo tempo (acorde). */
export const chord = (
  freqs: number[],
  at: number,
  duration: number,
  share: number,
  wave: OscillatorType = 'sine'
): Note[] => freqs.map((f) => soft(f, at, duration, share, wave))

/** Notas em sequência, `step` segundos entre uma e outra. */
export const run = (
  freqs: number[],
  at: number,
  step: number,
  duration: number,
  share: number,
  wave: OscillatorType = 'sine'
): Note[] => freqs.map((f, i) => soft(f, at + i * step, duration, share, wave))
