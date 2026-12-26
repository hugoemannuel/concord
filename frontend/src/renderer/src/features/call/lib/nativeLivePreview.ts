import type { NativeLiveEvent } from '../../../../../shared/nativeLive'
import { PREVIEW_JPEG_QUALITY, previewSize, stripDataUrl } from './screenPreview'

// A prévia da minha live nativa no Windows (docs/adr/0135): o helper manda
// imagens pequenas (JPEG) e elas são pintadas num canvas; o stream dele é a
// "minha tela" do app. Assim não baixo a minha própria live do servidor. As
// imagens só vêm enquanto alguém olha (tile à vista) ou uma foto é pedida.

export type PreviewImage = Extract<NativeLiveEvent, { event: 'preview' }>

/** Quanto esperar a próxima imagem para uma foto. */
export const SNAPSHOT_TIMEOUT_MS = 3000

function decode(image: PreviewImage): Promise<ImageBitmap> {
  const bytes = Uint8Array.from(atob(image.jpeg), (char) => char.charCodeAt(0))
  return createImageBitmap(new Blob([bytes], { type: 'image/jpeg' }))
}

/** Os previews no ar, pelo stream que a UI recebe. */
const byStream = new WeakMap<MediaStream, NativeLivePreview>()

export class NativeLivePreview {
  readonly stream: MediaStream
  private readonly canvas = document.createElement('canvas')
  private readonly context = this.canvas.getContext('2d')
  /** Quem quer imagens agora: tiles à vista e fotos pedidas. */
  private holders = 0
  private next: PreviewImage | null = null
  private painting = false
  private painted = false
  private waiting: (() => void)[] = []

  constructor(private readonly demand: (on: boolean) => void) {
    this.stream = this.canvas.captureStream()
    byStream.set(this.stream, this)
  }

  /** Uma imagem do helper; se ele for mais rápido que a pintura, só a última conta. */
  push(image: PreviewImage): void {
    this.next = image
    if (!this.painting) void this.paint()
  }

  /** Pede imagens até o release; a primeira pessoa liga, a última desliga. */
  hold(): () => void {
    if (this.holders++ === 0) this.demand(true)
    let held = true
    return () => {
      if (held && --this.holders === 0) this.demand(false)
      held = false
    }
  }

  /** A foto da prévia no cartão de perfil (JPEG em base64): da próxima imagem, ou da última. */
  async snapshot(): Promise<string | null> {
    const release = this.hold()
    await this.nextPainted()
    release()
    return this.painted ? this.photo() : null
  }

  /** O helper recomeçou (outra sala): pede de novo o que estava ligado. */
  renew(): void {
    if (this.holders > 0) this.demand(true)
  }

  stop(): void {
    this.stream.getTracks().forEach((track) => track.stop())
  }

  /** Resolve na próxima imagem, ou quando ela não vem a tempo. */
  private nextPainted(): Promise<void> {
    return new Promise((resolve) => {
      const timer = setTimeout(resolve, SNAPSHOT_TIMEOUT_MS)
      this.waiting.push(() => {
        clearTimeout(timer)
        resolve()
      })
    })
  }

  private async paint(): Promise<void> {
    this.painting = true
    while (this.next) {
      const image = this.next
      this.next = null
      await this.draw(image).catch(() => {})
    }
    this.painting = false
  }

  private async draw(image: PreviewImage): Promise<void> {
    const bitmap = await decode(image)
    const { canvas } = this
    // Trocar o tamanho apaga o canvas: só quando a janela mudou.
    if (canvas.width !== bitmap.width) canvas.width = bitmap.width
    if (canvas.height !== bitmap.height) canvas.height = bitmap.height
    this.context?.drawImage(bitmap, 0, 0)
    this.painted = true
    bitmap.close()
    this.waiting.splice(0).forEach((done) => done())
  }

  private photo(): string | null {
    const size = previewSize(this.canvas.width, this.canvas.height)
    if (!size) return null
    const small = document.createElement('canvas')
    small.width = size.width
    small.height = size.height
    small.getContext('2d')?.drawImage(this.canvas, 0, 0, size.width, size.height)
    return stripDataUrl(small.toDataURL('image/jpeg', PREVIEW_JPEG_QUALITY))
  }
}

/**
 * `el` mostra a minha live: pede imagens só enquanto ele está na área visível
 * (sem IntersectionObserver, conta como visível). Outros streams: nada a fazer.
 */
export function showNativePreview(el: Element, stream: MediaStream): (() => void) | undefined {
  const preview = byStream.get(stream)
  if (!preview) return undefined
  let release: (() => void) | null = preview.hold()
  const show = (visible: boolean): void => {
    if (visible) release ??= preview.hold()
    else {
      release?.()
      release = null
    }
  }
  if (typeof IntersectionObserver === 'undefined') return () => show(false)
  const observer = new IntersectionObserver((entries) => {
    const last = entries.at(-1)
    if (last) show(last.isIntersecting)
  })
  observer.observe(el)
  return () => {
    observer.disconnect()
    show(false)
  }
}

/** Foto da minha live nativa; undefined = o stream não é de uma prévia nativa. */
export function nativePreviewSnapshot(stream: MediaStream): Promise<string | null> | undefined {
  return byStream.get(stream)?.snapshot()
}
