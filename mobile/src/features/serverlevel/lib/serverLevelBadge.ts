// O selo "Nv. N" do servidor (do desktop: serverlevel/lib/serverLevelScene.ts). Mudou lá, mude aqui. Puro.

export interface ServerLevelBadgeLook {
  name: string
  /** As duas cores do degradê do fundo, na diagonal. */
  colors: [string, string]
  text: string
}

/** Um material por faixa. */
const BADGES: (ServerLevelBadgeLook & { from: number })[] = [
  { from: 30, name: 'Lendário', colors: ['#4c1d95', '#9d174d'], text: '#ffffff' },
  { from: 20, name: 'Cristal', colors: ['#a5f3fc', '#22d3ee'], text: '#062a33' },
  { from: 10, name: 'Ouro', colors: ['#fde68a', '#d4a017'], text: '#1c1404' },
  { from: 5, name: 'Prata', colors: ['#e2e8f0', '#94a3b8'], text: '#0f172a' },
  { from: -Infinity, name: 'Bronze', colors: ['#a0612a', '#6b3a12'], text: '#ffffff' }
]

export const serverLevelBadge = (level: number): ServerLevelBadgeLook => BADGES.find((b) => level >= b.from) ?? BADGES[BADGES.length - 1]
