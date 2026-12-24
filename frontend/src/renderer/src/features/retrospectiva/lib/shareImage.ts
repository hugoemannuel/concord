import logoUrl from '../../../assets/app-icons/padrao.svg'
import { API_BASE_URL } from '../../../shared/lib/config'
import { saveBlob } from '../../chat/lib/downloadFile'
import { profileMediaSrc } from '../../profile/lib/profileMedia'
import type { RetroStory } from '../api/retrospectiva'
import { CARD_FONTS, CARD_HEIGHT, CARD_WIDTH, drawShareCard, type CardImages } from './shareCard'
import { titleLook } from './titleLook'

async function loadImage(src: string): Promise<HTMLImageElement> {
  const image = new Image()
  image.src = src
  await image.decode()
  return image
}

/** A foto da pessoa; sem foto, ou se ela não baixar, o cartão sai com a inicial. */
async function loadAvatar(url: string | null): Promise<ImageBitmap | null> {
  const src = profileMediaSrc(url, API_BASE_URL, { animate: false })
  if (!src) return null
  try {
    // no-store: a cópia do <img> no cache veio sem CORS e faria o fetch falhar.
    const res = await fetch(src, { cache: 'no-store' })
    return res.ok ? await createImageBitmap(await res.blob()) : null
  } catch {
    return null
  }
}

/** O canvas só usa fonte que já baixou. */
async function loadFonts(): Promise<void> {
  const { display, body, note } = CARD_FONTS
  await Promise.all([`40px "${display}"`, `500 40px "${body}"`, `700 40px "${body}"`, `700 40px "${note}"`].map((f) => document.fonts.load(f)))
}

async function loadImages(story: RetroStory): Promise<CardImages> {
  const [art, logo, avatar] = await Promise.all([
    loadImage(titleLook(story.title.key).art),
    loadImage(logoUrl),
    loadAvatar(story.person.avatar_url)
  ])
  return { art, logo, avatar }
}

/** Desenha o cartão no canvas (que também é a prévia na tela). */
export async function paintShareCard(canvas: HTMLCanvasElement, story: RetroStory): Promise<void> {
  const [images] = await Promise.all([loadImages(story), loadFonts()])
  canvas.width = CARD_WIDTH
  canvas.height = CARD_HEIGHT
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas indisponível')
  drawShareCard(ctx, story, images)
}

function toPng(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Falha ao gerar a imagem'))), 'image/png')
  )
}

const filename = (year: number): string => `retrospectiva-salinha-${year}.png`

export async function saveCard(canvas: HTMLCanvasElement, year: number): Promise<void> {
  saveBlob(await toPng(canvas), filename(year))
}

/** O ClipboardItem recebe a promessa: a escrita começa ainda no gesto do clique. */
export function copyCard(canvas: HTMLCanvasElement): Promise<void> {
  return navigator.clipboard.write([new ClipboardItem({ 'image/png': toPng(canvas) })])
}

/** O aparelho abre a folha de compartilhar com arquivo (celular, no navegador)? */
export function canShareImage(): boolean {
  if (typeof navigator.share !== 'function' || typeof navigator.canShare !== 'function') return false
  return navigator.canShare({ files: [new File([''], filename(0), { type: 'image/png' })] })
}

/** false = a pessoa fechou a folha sem escolher (não é erro). */
export async function shareCard(canvas: HTMLCanvasElement, year: number): Promise<boolean> {
  const file = new File([await toPng(canvas)], filename(year), { type: 'image/png' })
  try {
    await navigator.share({ files: [file] })
    return true
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') return false
    throw err
  }
}
