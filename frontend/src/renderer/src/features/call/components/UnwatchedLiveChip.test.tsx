import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'

const call = vi.hoisted(() => ({ watchScreen: vi.fn() }))
vi.mock('../store/callStore', () => ({
  useCallStore: (select: (s: typeof call) => unknown) => select(call)
}))

import UnwatchedLiveChip from './UnwatchedLiveChip'

const user = { id: 'u4', username: 'mariana', display_name: 'Mariana Costa' }

describe('UnwatchedLiveChip', () => {
  it('exibe nome, selo Ao vivo e botão Assistir em layout em fluxo (sem sobreposição)', () => {
    const html = renderToStaticMarkup(
      <UnwatchedLiveChip entry={{ userId: 'u4', stream: null, local: false, watching: false }} user={user} />
    )
    expect(html).toContain('Mariana Costa')
    expect(html).toContain('Ao vivo')
    expect(html).toContain('>Assistir<')
    expect(html).not.toContain('absolute')
  })
})
