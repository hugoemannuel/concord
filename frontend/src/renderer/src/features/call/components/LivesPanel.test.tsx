import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../../shared/ui/Avatar', () => ({ default: () => <u data-avatar /> }))
vi.mock('./StreamAudioControls', () => ({
  StreamVolume: ({ userId }: { userId: string }) => <i data-volume={userId} />
}))
vi.mock('./SoloAudioButton', () => ({
  SoloAudioButton: ({ userId }: { userId: string }) => <i data-solo={userId} />
}))
const call = {
  focusedScreenUserId: null as string | null,
  watchScreen: vi.fn(),
  stopWatchingScreen: vi.fn(),
  setFocusedScreenUser: vi.fn()
}
vi.mock('../store/callStore', () => ({
  useCallStore: (select: (s: typeof call) => unknown) => select(call)
}))

import { renderToStaticMarkup } from 'react-dom/server'
import LivesPanel, { LiveRow } from './LivesPanel'

const ana = { id: 'ana', username: 'ana', display_name: 'Ana' }
const bia = { id: 'bia', username: 'bia', display_name: 'Bia' }
const nameOf = (id: string) => [ana, bia].find((u) => u.id === id) ?? ana
const watching = { userId: 'ana', stream: null, local: false, watching: true }
const paused = { userId: 'bia', stream: null, local: false, watching: false }

describe('LivesPanel', () => {
  beforeEach(() => {
    call.focusedScreenUserId = null
    call.watchScreen.mockReset()
    call.stopWatchingScreen.mockReset()
    call.setFocusedScreenUser.mockReset()
  })

  it('lista cada live com a chave, e volume e "só esta" só nas que assisto', () => {
    const html = renderToStaticMarkup(
      <LivesPanel lives={[watching, paused]} nameOf={nameOf} onClose={() => {}} />
    )
    expect(html).toContain('Lives na call')
    expect(html).toContain('Escolha quais lives ficam na sua tela. Só muda para você.')
    expect(html).toContain('aria-label="Assistir a live de Ana"')
    expect(html).toContain('aria-checked="true"')
    expect(html).toContain('aria-checked="false"')
    expect(html).toContain('data-volume="ana"')
    expect(html).toContain('data-solo="ana"')
    expect(html).not.toContain('data-volume="bia"')
    expect(html).toContain('Fora da sua tela: fica num cartão pequeno embaixo.')
  })

  it('ligar a chave assiste sem mudar o foco', () => {
    call.focusedScreenUserId = 'ana'
    // Os stores estão simulados: dá para chamar a linha e pegar a chave.
    const row = LiveRow({ entry: paused, user: bia })
    const toggle = findSwitch(row)
    toggle.props.onChange(true)
    expect(call.watchScreen).toHaveBeenCalledWith('bia')
    expect(call.setFocusedScreenUser).toHaveBeenCalledWith('ana')
  })

  it('desligar a chave tira a live da tela', () => {
    const row = LiveRow({ entry: watching, user: ana })
    findSwitch(row).props.onChange(false)
    expect(call.stopWatchingScreen).toHaveBeenCalledWith('ana')
    expect(call.watchScreen).not.toHaveBeenCalled()
  })
})

interface El {
  props: { children?: unknown; onChange?: (on: boolean) => void; checked?: boolean }
}
/** Acha o <Switch> (tem `checked`) na árvore devolvida pelo componente. */
function findSwitch(node: unknown): { props: { onChange: (on: boolean) => void } } {
  const stack = [node]
  while (stack.length) {
    const cur = stack.pop()
    if (!cur || typeof cur !== 'object') continue
    if (Array.isArray(cur)) {
      stack.push(...cur)
      continue
    }
    const el = cur as El
    if (el.props && 'checked' in el.props) return el as never
    if (el.props) stack.push(el.props.children)
  }
  throw new Error('sem Switch')
}
