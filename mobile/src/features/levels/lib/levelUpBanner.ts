// Faixa de "Você subiu de nível!" (porte do LevelUpBanner do desktop, sem confete nem som).
import { levelTier } from './levels'

// Os marcos (10, 20 … 100) na ordem do desktop (frontend .../levels/lib/levels.ts, MILESTONE_INFO).
const MILESTONES = [
  { title: 'Chuva de moedas', durationMs: 2800 },
  { title: 'Onda dourada', durationMs: 2600 },
  { title: 'Vinhas de esmeralda', durationMs: 3400 },
  { title: 'Maré de safira', durationMs: 4300 },
  { title: 'Cristais de ametista', durationMs: 4900 },
  { title: 'Fogo de rubi', durationMs: 5100 },
  { title: 'Prisma de diamante', durationMs: 5500 },
  { title: 'Buraco negro', durationMs: 5900 },
  { title: 'Constelação', durationMs: 6400 }
]
const LEGENDARY = { title: 'Lendário', durationMs: 8000 }

/** Quanto a faixa fica na tela num nível comum. */
export const BANNER_MS = 4000

export interface Milestone {
  level: number
  title: string
  durationMs: number
}

/** O maior nível redondo cruzado nesta subida (cada centena é Lendária de novo). */
export function milestoneFor(level: number, previous: number): Milestone | null {
  const round10 = Math.floor(level / 10) * 10
  if (round10 < 10 || round10 <= previous) return null
  const info = round10 % 100 === 0 ? LEGENDARY : MILESTONES[((round10 / 10) % 10) - 1]
  return { level: round10, ...info }
}

export type BannerIcon = 'arrow-up' | 'trophy' | 'star'

export interface LevelUpBannerInfo {
  headline: string
  detail: string
  icon: BannerIcon
  /** "Nova faixa: <nome>!" quando entra numa faixa nova. */
  tierReveal: string | null
  color: string
  durationMs: number
}

/** Título: a minha subida ou a de outra pessoa (`name` vem só quando é de outra pessoa). */
function headline(level: number, milestone: Milestone | null, name?: string): string {
  if (name === undefined) return milestone ? `Marco ${milestone.level} alcançado!` : 'Você subiu de nível!'
  const who = name || 'Essa pessoa'
  return milestone ? `${who} chegou ao marco ${milestone.level}` : `${who} está no nível ${level}`
}

export function levelUpBanner(level: number, previous: number, name?: string): LevelUpBannerInfo {
  const tier = levelTier(level)
  const milestone = milestoneFor(level, previous)
  return {
    headline: headline(level, milestone, name),
    detail: `Faixa ${tier.name}${milestone ? ` · ${milestone.title}` : ''}`,
    icon: level >= 100 ? 'star' : milestone ? 'trophy' : 'arrow-up',
    tierReveal: level > 1 && levelTier(previous).name !== tier.name ? tier.name : null,
    color: tier.color,
    // No marco a faixa fica até a cena em tela cheia acabar.
    durationMs: Math.max(BANNER_MS, milestone ? milestone.durationMs + 600 : 0)
  }
}
