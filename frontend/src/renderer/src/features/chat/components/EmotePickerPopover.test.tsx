import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ComponentProps, ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

vi.mock('react-dom', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-dom')>()),
  createPortal: (node: ReactNode) => node
}))
vi.mock('../../navigation/hooks/useIsMobile', () => ({ useIsMobile: () => false }))
const grid = vi.hoisted(() => ({ onPick: (_emoji: string): void => {} }))
vi.mock('../../emojis/components/EmojiPickerGrid', () => ({
  default: ({ onPick }: { onPick: (emoji: string) => void }) => {
    grid.onPick = onPick
    return null
  }
}))

import EmotePickerPopover from './EmotePickerPopover'

type Props = ComponentProps<typeof EmotePickerPopover>

function render(props: Partial<Props> = {}): string {
  vi.stubGlobal('document', { body: {} })
  return renderToStaticMarkup(<EmotePickerPopover onSelect={vi.fn()} onClose={vi.fn()} {...props} />)
}

describe('EmotePickerPopover', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('sem super reação (Melhorias): não há o botão, e a escolha vai normal', () => {
    const onSelect = vi.fn()
    const onClose = vi.fn()
    expect(render({ onSelect, onClose })).not.toContain('Super reação')
    grid.onPick('🔥')
    expect(onSelect).toHaveBeenCalledWith('🔥', 'normal')
    expect(onClose).toHaveBeenCalled()
  })

  it('aberto pelo botão de super reação: já ligado, e a escolha vai como super', () => {
    const onSelect = vi.fn()
    const html = render({ onSelect, superReaction: { initial: true } })
    expect(html).toMatch(/aria-pressed="true"[^>]*aria-label="Super reação"/)
    grid.onPick('🔥')
    expect(onSelect).toHaveBeenCalledWith('🔥', 'super')
  })

  it('aberto pelo "+" dos chips: desligado, solto na tela, e o foco volta ao botão', () => {
    const anchor = { isConnected: true, focus: vi.fn() } as unknown as HTMLElement
    const html = render({ anchor, superReaction: { initial: false } })
    expect(html).toContain('aria-pressed="false"')
    expect(html).toContain('fixed z-50')
    grid.onPick('🔥')
    expect(anchor.focus).toHaveBeenCalled()
  })
})
