import type { RetroStory } from '../api/retrospectiva'

export type ScreenId =
  | 'abertura'
  | 'dias'
  | 'mensagens'
  | 'horario'
  | 'call'
  | 'gente'
  | 'lives'
  | 'reacoes'
  | 'conquistas'
  | 'comeco'
  | 'titulo'
  | 'cartao'

const MAX_SCREENS = 10
const MIN_SCREENS = 6
/** Títulos que vêm do horário: para eles, a tela do horário não pode sair. */
const HOUR_TITLES = ['coruja', 'galo']

const ORDER: { id: ScreenId; has: (s: RetroStory) => boolean }[] = [
  { id: 'abertura', has: () => true },
  { id: 'dias', has: () => true },
  { id: 'mensagens', has: (s) => s.messages !== null },
  { id: 'horario', has: (s) => s.hours !== null },
  { id: 'call', has: (s) => s.voice !== null },
  { id: 'gente', has: (s) => s.friends > 0 || (s.voice?.people ?? 0) > 0 },
  { id: 'lives', has: (s) => s.lives !== null },
  { id: 'reacoes', has: (s) => s.reactions !== null },
  { id: 'conquistas', has: (s) => s.badges !== null || s.gifts > 0 || s.level > 1 },
  { id: 'titulo', has: () => true },
  { id: 'cartao', has: () => true }
]

/** Para quem tem pouco: entram antes do título, nesta ordem, até dar seis. */
const FILLERS: ScreenId[] = ['conquistas', 'comeco']

/** As telas da pessoa, na ordem: de 6 a 10, conforme o que ela tem para contar. */
export function screensFor(story: RetroStory): ScreenId[] {
  let list = ORDER.filter((s) => s.has(story)).map((s) => s.id)
  if (list.length > MAX_SCREENS) {
    const out: ScreenId = HOUR_TITLES.includes(story.title.key) ? 'lives' : 'horario'
    list = list.filter((id) => id !== out)
  }
  for (const id of FILLERS) {
    if (list.length < MIN_SCREENS && !list.includes(id)) list.splice(-2, 0, id)
  }
  return list
}
