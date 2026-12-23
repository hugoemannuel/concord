import type { RetroStory } from '../api/retrospectiva'
import { shareRank, shareStats, type ShareStat } from './shareStats'
import { titleLook, type TitleLook } from './titleLook'

export const CARD_WIDTH = 1080
export const CARD_HEIGHT = 1920

const NIGHT = '#1b0a4f'
const SHADE = '#0d0430'
const CREAM = '#fff4dc'
const YELLOW = '#ffd56b'
const VIOLET = '#9b6aff'
const LILAC = '#e6dbff'

export const CARD_FONTS = { display: 'Chango', body: 'Outfit Variable', note: 'Caveat' }

type Ctx = CanvasRenderingContext2D
type Sized = CanvasImageSource & { width: number; height: number }

export interface CardImages {
  art: Sized
  logo: Sized
  /** null = sem foto (ou ela não carregou): vai a inicial. */
  avatar: Sized | null
}

/** Onde a luz sai e até onde ela abre. */
const LAMP = { x: CARD_WIDTH / 2, y: 262, half: 176, foot: 640 }
const PANEL_TOP = 1392
const MARGIN = 72

interface TextStyle {
  font: string
  max: number
  min: number
  width: number
  rows: number
}

function wrap(ctx: Ctx, words: string[], width: number): string[] {
  return words.reduce<string[]>((lines, word) => {
    const last = lines.at(-1)
    const joined = last === undefined ? word : `${last} ${word}`
    if (last !== undefined && ctx.measureText(joined).width <= width) return [...lines.slice(0, -1), joined]
    return [...lines, word]
  }, [])
}

/** O maior tamanho em que o texto cabe na largura e no número de linhas. */
export function fitLines(ctx: Ctx, text: string, style: TextStyle): { lines: string[]; size: number } {
  const words = text.split(' ')
  let lines: string[] = []
  for (let size = style.max; size > style.min; size -= 3) {
    ctx.font = `${size}px "${style.font}"`
    lines = wrap(ctx, words, style.width)
    if (lines.length <= style.rows && lines.every((l) => ctx.measureText(l).width <= style.width)) return { lines, size }
  }
  return { lines, size: style.min }
}

function polygon(ctx: Ctx, points: [number, number][]): void {
  ctx.beginPath()
  points.forEach(([x, y]) => ctx.lineTo(x, y))
  ctx.closePath()
}

function beamPath(ctx: Ctx): void {
  polygon(ctx, [
    [LAMP.x - LAMP.half, LAMP.y],
    [LAMP.x + LAMP.half, LAMP.y],
    [LAMP.x + LAMP.foot, CARD_HEIGHT],
    [LAMP.x - LAMP.foot, CARD_HEIGHT]
  ])
}

function drawLamp(ctx: Ctx, light: string): void {
  ctx.fillStyle = SHADE
  ctx.fillRect(LAMP.x - 5, 0, 10, 110)
  ctx.beginPath()
  ctx.arc(LAMP.x, 100, 32, 0, Math.PI * 2)
  ctx.fill()
  ctx.beginPath()
  ctx.ellipse(LAMP.x, LAMP.y, LAMP.half + 14, 172, 0, Math.PI, 0)
  ctx.fill()
  ctx.fillStyle = light
  ctx.beginPath()
  ctx.ellipse(LAMP.x, LAMP.y, LAMP.half, 36, 0, 0, Math.PI * 2)
  ctx.fill()
}

/** O título, na cor da parede ou na da luz (é desenhado duas vezes, como na tela). */
function drawHeadline(ctx: Ctx, story: RetroStory, color: string): void {
  ctx.fillStyle = color
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  ctx.font = `700 74px "${CARD_FONTS.note}"`
  ctx.fillText('Meu 2026 na Salinha', LAMP.x, 408)
  const { lines, size } = fitLines(ctx, story.title.name, { font: CARD_FONTS.display, max: 148, min: 60, width: 960, rows: 2 })
  ctx.font = `${size}px "${CARD_FONTS.display}"`
  lines.forEach((line, i) => ctx.fillText(line, LAMP.x, 418 + size * (i + 1) * 0.98))
}

function drawScene(ctx: Ctx, story: RetroStory, look: TitleLook): void {
  ctx.fillStyle = look.wall
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT)
  drawHeadline(ctx, story, look.onWall)
  ctx.save()
  beamPath(ctx)
  ctx.clip()
  ctx.fillStyle = look.light
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT)
  drawHeadline(ctx, story, NIGHT)
  ctx.restore()
  // Da mesma cor nos dois lados, uma passada só por cima apaga a emenda.
  if (look.onWall === NIGHT) drawHeadline(ctx, story, NIGHT)
  drawLamp(ctx, look.light)
}

/** A imagem inteira dentro da caixa, encostada embaixo. */
function drawContained(ctx: Ctx, image: Sized, box: { x: number; bottom: number; width: number; height: number }): void {
  const scale = Math.min(box.width / image.width, box.height / image.height)
  const [w, h] = [image.width * scale, image.height * scale]
  ctx.drawImage(image, box.x + (box.width - w) / 2, box.bottom - h, w, h)
}

function drawStat(ctx: Ctx, stat: ShareStat, x: number, y: number, max: number): void {
  ctx.fillStyle = YELLOW
  const { size } = fitLines(ctx, stat.value, { font: CARD_FONTS.display, max, min: 40, width: 272, rows: 1 })
  ctx.font = `${size}px "${CARD_FONTS.display}"`
  ctx.fillText(stat.value, x, y)
  ctx.fillStyle = LILAC
  ctx.font = `500 36px "${CARD_FONTS.body}"`
  ctx.fillText(stat.label, x, y + 46)
}

/** O painel de baixo, com o topo torto da moldura do logo. */
function drawPanel(ctx: Ctx, stats: ShareStat[]): void {
  ctx.fillStyle = NIGHT
  polygon(ctx, [
    [0, PANEL_TOP + 44],
    [CARD_WIDTH, PANEL_TOP],
    [CARD_WIDTH, CARD_HEIGHT],
    [0, CARD_HEIGHT]
  ])
  ctx.fill()
  ctx.textAlign = 'left'
  // Poucos números cabem numa fileira só, maior e no meio do painel.
  const [top, size] = stats.length > 3 ? [148, 84] : [240, 150]
  stats.forEach((stat, i) => drawStat(ctx, stat, MARGIN + (i % 3) * 322, PANEL_TOP + top + Math.floor(i / 3) * 152, size))
}

function drawAvatar(ctx: Ctx, story: RetroStory, avatar: Sized | null): void {
  const [x, y, r] = [MARGIN + 46, CARD_HEIGHT - 88, 46]
  ctx.save()
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.clip()
  ctx.fillStyle = VIOLET
  ctx.fillRect(x - r, y - r, r * 2, r * 2)
  if (avatar) {
    const side = Math.min(avatar.width, avatar.height)
    ctx.drawImage(avatar, (avatar.width - side) / 2, (avatar.height - side) / 2, side, side, x - r, y - r, r * 2, r * 2)
  } else {
    ctx.fillStyle = CREAM
    ctx.textAlign = 'center'
    ctx.font = `46px "${CARD_FONTS.display}"`
    ctx.fillText(story.person.name.trim().charAt(0).toUpperCase(), x, y + 17)
  }
  ctx.restore()
}

function drawFooter(ctx: Ctx, story: RetroStory, images: CardImages): void {
  drawAvatar(ctx, story, images.avatar)
  ctx.textAlign = 'left'
  ctx.fillStyle = CREAM
  const { size } = fitLines(ctx, story.person.name, { font: CARD_FONTS.body, max: 46, min: 26, width: 500, rows: 1 })
  ctx.font = `700 ${size}px "${CARD_FONTS.body}"`
  ctx.fillText(story.person.name, MARGIN + 116, CARD_HEIGHT - 73, 520)
  ctx.font = `44px "${CARD_FONTS.display}"`
  ctx.textAlign = 'right'
  ctx.fillText('Salinha', CARD_WIDTH - MARGIN, CARD_HEIGHT - 72)
  const width = ctx.measureText('Salinha').width
  ctx.drawImage(images.logo, CARD_WIDTH - MARGIN - width - 96, CARD_HEIGHT - 126, 76, 76)
}

/** A melhor posição, como etiqueta colada torta por cima do desenho. */
function drawRank(ctx: Ctx, text: string | null): void {
  if (!text) return
  ctx.save()
  ctx.translate(CARD_WIDTH - 56, PANEL_TOP - 24)
  ctx.rotate(-0.07)
  ctx.font = `700 46px "${CARD_FONTS.body}"`
  ctx.textAlign = 'right'
  const width = ctx.measureText(text).width + 64
  ctx.fillStyle = CREAM
  ctx.beginPath()
  ctx.roundRect(-width, -60, width, 88, 14)
  ctx.fill()
  ctx.fillStyle = NIGHT
  ctx.fillText(text, -32, 0)
  ctx.restore()
}

export function drawShareCard(ctx: Ctx, story: RetroStory, images: CardImages): void {
  const stats = shareStats(story)
  drawScene(ctx, story, titleLook(story.title.key))
  drawContained(ctx, images.art, { x: 130, bottom: PANEL_TOP + 22, width: 820, height: 610 })
  drawPanel(ctx, stats)
  drawRank(ctx, shareRank(story))
  drawFooter(ctx, story, images)
}
