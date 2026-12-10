import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('./LivesPanel', () => ({ default: () => <section data-panel /> }))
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
    strip.showNonVideo = true
  })

  it('mostra quantas lives assisto, com o painel fechado', () => {
    const html = render([live('ana', true), live('bia', false)])
    expect(html).toContain('Lives 1/2')
    expect(html).toContain('aria-expanded="false"')
    expect(html).not.toContain('data-panel')
  })

  it('não repete os formatos do mosaico', () => {
    const html = render([live('ana', true)])
    expect(html).not.toContain('Grade')
    expect(html).not.toContain('Foco')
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

  it('em modo foco exibe o botão Voltar para a grade', () => {
    const html = renderToStaticMarkup(
      <StageToolbar screens={[live('ana', true)]} nameOf={() => user} inFocus onExitFocus={() => {}} />
    )
    expect(html).toContain('Voltar para a grade')
  })
})
