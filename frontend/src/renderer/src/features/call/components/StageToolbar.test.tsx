import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('./LivesPanel', () => ({ default: () => <section data-panel /> }))
const call = { focusedScreenUserId: null as string | null, setFocusedScreenUser: vi.fn() }
vi.mock('../store/callStore', () => ({
  useCallStore: (select: (s: typeof call) => unknown) => select(call)
}))
const strip = { showNonVideo: true, toggleNonVideo: vi.fn() }
vi.mock('../store/participantStripStore', () => ({
  useParticipantStripStore: (select: (s: typeof strip) => unknown) => select(strip)
}))

import { renderToStaticMarkup } from 'react-dom/server'
import StageToolbar from './StageToolbar'
import type { ScreenEntry } from '../lib/screenWatch'

const user = { id: 'x', username: 'x', display_name: 'X' }
const live = (userId: string, watching: boolean, local = false): ScreenEntry => ({
  userId,
  stream: null,
  local,
  watching
})
const render = (screens: ScreenEntry[]): string =>
  renderToStaticMarkup(<StageToolbar screens={screens} nameOf={() => user} />)

/** A tag de abertura do botão com esse rótulo. */
const tagOf = (html: string, label: string): string => {
  const at = html.indexOf(`aria-label="${label}"`)
  return html.slice(html.lastIndexOf('<', at), html.indexOf('>', at))
}

describe('StageToolbar', () => {
  beforeEach(() => {
    call.focusedScreenUserId = null
    strip.showNonVideo = true
  })

  it('sem foco, Grade está marcada e mostra quantas lives assisto', () => {
    const html = render([live('ana', true), live('bia', false)])
    expect(tagOf(html, 'Grade')).toContain('aria-pressed="true"')
    expect(tagOf(html, 'Foco')).toContain('aria-pressed="false"')
    expect(html).toContain('Lives 1/2')
    expect(html).not.toContain('data-panel')
  })

  it('com foco numa live assistida, Foco está marcado', () => {
    call.focusedScreenUserId = 'ana'
    const html = render([live('ana', true)])
    expect(tagOf(html, 'Foco')).toContain('aria-pressed="true"')
  })

  it('sem nenhuma live assistida, Foco fica desabilitado', () => {
    expect(tagOf(render([live('ana', false)]), 'Foco')).toContain('disabled')
  })

  it('só com a minha tela, não há botão de Lives', () => {
    expect(render([live('eu', true, true)])).not.toContain('Lives ')
  })

  it('"Sem vídeo" reflete a preferência', () => {
    const on = tagOf(render([live('ana', true)]), 'Mostrar participantes sem vídeo')
    expect(on).toContain('aria-pressed="true"')
    strip.showNonVideo = false
    const off = tagOf(render([live('ana', true)]), 'Mostrar participantes sem vídeo')
    expect(off).toContain('aria-pressed="false"')
  })
})
