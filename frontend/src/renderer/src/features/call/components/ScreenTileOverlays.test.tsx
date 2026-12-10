import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'

const drawing = vi.hoisted(() => ({ active: false }))
vi.mock('../store/annotationStore', () => ({
  useAnnotationStore: (select: (s: object) => unknown) =>
    select({ drawingActive: { u1: drawing.active }, toggleDrawing: () => {} })
}))
vi.mock('../../palpites/components/PalpiteChip', () => ({
  default: () => <span data-testid="palpite-chip" />
}))
vi.mock('./SoloAudioButton', () => ({
  SoloAudioChip: ({ userId }: { userId: string }) => <span data-solo={userId} />
}))
vi.mock('./ScreenWatchersOverlay', () => ({
  default: ({ className }: { className?: string }) => (
    <div data-testid="watchers" className={className} />
  )
}))

import ScreenTileOverlays from './ScreenTileOverlays'

const user = { id: 'u1', username: 'ana', display_name: 'Ana' }

const render = (props: Partial<Parameters<typeof ScreenTileOverlays>[0]> = {}): string =>
  renderToStaticMarkup(<ScreenTileOverlays user={user} watchers={[user]} {...props} />)

describe('ScreenTileOverlays', () => {
  beforeEach(() => {
    drawing.active = false
  })

  it('faixa superior unificada com Ao vivo, espectadores, Desenhar e Parar de assistir só aparece no hover/foco', () => {
    const html = render({ onClose: () => {} })
    expect(html).toContain('Ao vivo')
    expect(html).toContain('Anotações na transmissão')
    expect(html).toContain('aria-label="Parar de assistir"')
    expect(html).toContain('data-testid="watchers"')
    // A faixa inteira está dentro de HOVER_REVEAL (X não fica flutuando permanente).
    const topBarStart = html.indexOf('bg-gradient-to-b')
    expect(topBarStart).toBeGreaterThan(-1)
    const topBarTag = html.slice(html.lastIndexOf('<div', topBarStart), html.indexOf('>', topBarStart))
    expect(topBarTag).toContain('group-hover/tile:opacity-100')
    expect(topBarTag).toContain('opacity-0')
  })

  it('desenhando, a faixa superior fica visível para sinalizar o modo', () => {
    drawing.active = true
    const html = render({ onClose: () => {} })
    const topBarStart = html.indexOf('bg-gradient-to-b')
    const topBarTag = html.slice(html.lastIndexOf('<div', topBarStart), html.indexOf('>', topBarStart))
    expect(topBarTag).not.toContain('opacity-0')
  })

  it('quando onExitFocus é passado, mostra botão "Voltar para a grade" dentro da faixa superior', () => {
    const html = render({ onExitFocus: () => {} })
    expect(html).toContain('aria-label="Voltar para a grade"')
  })

  it('o chip do palpite e marcador de "só esta" ficam em cima das lives, não das câmeras', () => {
    expect(render()).toContain('data-testid="palpite-chip"')
    expect(render()).toContain('data-solo="u1"')
    expect(render({ isScreen: false })).not.toContain('data-testid="palpite-chip"')
    expect(render({ isScreen: false })).not.toContain('data-solo')
  })
})
