import { levelUpEffects, RAINBOW, type MilestoneKind } from './levels'
import { buildScene, DRAWS_NUMBER, IMPACT_MS, type SceneInput } from './milestoneScenes'
import { LUMEN_TITLE_MS } from './lumenTimeline'
import { GENESIS_TITLE_MS } from './genesisTimeline'
import { APEX_TITLE_MS } from './apexTimeline'
import { GEODE_TITLE_MS } from './geodeTimeline'
import { EMBER_TITLE_MS } from './emberTimeline'
import { TIDE_TITLE_MS } from './tideTimeline'
import { VINES_NUMBER_GRADIENT, VINES_TITLE_MS } from './vinesScene'
import { VOID_TITLE_MS } from './voidTimeline'
import type { Scene } from './sceneKit'

export type ScreenSceneKind = MilestoneKind

/**
 * Cena em tela cheia da SUA subida (LevelUpMilestone): a de cada marco
 * (10, 20…). Tudo o que o componente
 * precisa, já decidido aqui (o componente só desenha).
 */
export interface ScreenScene {
  kind: ScreenSceneKind
  /** Nível mostrado (o marco cruzado). */
  level: number
  color: string
  accent: string
  /** Cores das partículas. */
  colors: string[]
  /** Partículas que a cena pode criar. */
  budget: number
  power: number
  durationMs: number
  /** Quando o número/título entra (ms). */
  titleAt: number
  /** Quando a cena "bate" e o overlay treme (ms). */
  impactMs: number
  /** Texto grande ("20", "LENDÁRIO"). */
  numberText: string
  /** Faixa embaixo do número. */
  label: string
  /** Degradê do número grande. */
  gradient: string
  /** Coroa em cima (lendário). */
  crown: boolean
  /** A cena desenha o próprio número (o título em DOM só guarda o lugar). */
  drawsNumber: boolean
}

/** Quando o título entra em cada cena de marco (ms): depois do "momento" dela. */
const TITLE_AT: Record<MilestoneKind, number> = {
  coins: 150,
  shockwave: 120,
  vines: VINES_TITLE_MS,
  ripple: TIDE_TITLE_MS,
  crystals: GEODE_TITLE_MS,
  fire: EMBER_TITLE_MS,
  prism: LUMEN_TITLE_MS,
  blackhole: VOID_TITLE_MS,
  constellation: GENESIS_TITLE_MS,
  legendary: APEX_TITLE_MS
}

/** Degradê do número de um marco (as vinhas têm o próprio, para ler sobre o verde). */
function milestoneGradient(kind: MilestoneKind, tier: { color: string; accent: string }): string {
  if (kind === 'legendary') return `linear-gradient(90deg, ${RAINBOW.join(', ')})`
  if (kind === 'vines') return VINES_NUMBER_GRADIENT
  return `linear-gradient(180deg, #ffffff 0%, ${tier.color} 45%, ${tier.accent} 100%)`
}

/**
 * A cena da subida de `previous` para `level`, ou null se ela não tem cena
 * (subida comum).
 */
export function screenSceneFor(level: number, previous: number): ScreenScene | null {
  const fx = levelUpEffects(level, previous)
  const milestone = fx.milestone
  if (!milestone) return null
  const { kind, tier } = milestone
  const legendary = kind === 'legendary'
  return {
    kind,
    level: milestone.level,
    color: tier.color,
    accent: tier.accent,
    colors: fx.colors,
    budget: fx.milestoneParticles,
    power: fx.power,
    durationMs: milestone.durationMs,
    titleAt: TITLE_AT[kind],
    impactMs: IMPACT_MS[kind],
    numberText: legendary ? 'LENDÁRIO' : String(milestone.level),
    label: legendary ? `Nível ${milestone.level}` : `Marco ${milestone.level} · ${milestone.title}`,
    gradient: milestoneGradient(kind, tier),
    crown: legendary,
    drawsNumber: DRAWS_NUMBER.has(kind)
  }
}

/** Monta o desenho da cena de marco no canvas. */
export function buildScreenScene(
  kind: ScreenSceneKind,
  input: SceneInput,
  ctx: CanvasRenderingContext2D
): Scene {
  return buildScene(kind, input, ctx)
}

export interface SceneLayout {
  w: number
  h: number
  /** Centro do número. */
  cx: number
  cy: number
  /** Tamanho do número (o mesmo no canvas e no título em DOM). */
  fontPx: number
}

/** Onde fica o número da cena numa tela `w`×`h` (do celular ao monitor largo). */
export function sceneLayout(w: number, h: number): SceneLayout {
  return { w, h, cx: w / 2, cy: h * 0.46, fontPx: Math.round(Math.min(w * 0.24, h * 0.32, 280)) }
}
