import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useAddBotStore } from '../store/addBotStore'
import { BOT_ID } from './botFixture'
import { openBotLink } from './openBotLink'

class FakeElement {
  constructor(private href: string | null) {}
  closest(): { href: string } | null {
    return this.href ? { href: this.href } : null
  }
}
vi.stubGlobal('Element', FakeElement)

const click = (target: unknown): { event: MouseEvent; prevented: () => boolean } => {
  const preventDefault = vi.fn()
  const keys = { button: 0, ctrlKey: false, metaKey: false, shiftKey: false, defaultPrevented: false }
  return { event: { target, ...keys, preventDefault } as never, prevented: () => preventDefault.mock.calls.length > 0 }
}

describe('clique num link de bot', () => {
  beforeEach(() => useAddBotStore.getState().close())

  it('abre a confirmação no app', () => {
    const c = click(new FakeElement(`https://app-salinha.bhrx.com.br/bots/${BOT_ID}/adicionar`))
    openBotLink(c.event)
    expect(c.prevented()).toBe(true)
    expect(useAddBotStore.getState().botId).toBe(BOT_ID)
  })

  it('o resto segue o caminho normal', () => {
    for (const target of [new FakeElement('https://exemplo.com/'), new FakeElement(null), null]) {
      const c = click(target)
      openBotLink(c.event)
      expect(c.prevented()).toBe(false)
    }
    expect(useAddBotStore.getState().botId).toBeNull()
  })
})
