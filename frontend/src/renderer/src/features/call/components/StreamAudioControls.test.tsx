import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'

vi.mock('./AnnotationVisibilityButton', () => ({ AnnotationVisibilityButton: () => null }))

import { streamAudioKey, useUserAudioStore } from '../store/userAudioStore'
import { StreamVolume } from './StreamAudioControls'

beforeEach(() => {
  useUserAudioStore.setState({ settings: {} })
})

// Issue #652: o volume da transmissão de alguém também vai até 200%.
describe('StreamVolume', () => {
  it('sem ajuste, 100% num controle que vai até 200%', () => {
    const html = renderToStaticMarkup(<StreamVolume userId="u1" />)
    expect(html).toContain('max="200"')
    expect(html).toContain('value="100"')
    expect(html).toContain('title="Volume: 100%"')
  })

  it('mostra o reforço escolhido (acima de 100%)', () => {
    useUserAudioStore.getState().setVolume(streamAudioKey('u1'), 1.6)
    const html = renderToStaticMarkup(<StreamVolume userId="u1" />)
    expect(html).toContain('value="160"')
    expect(html).toContain('title="Volume: 160%"')
  })

  it('silenciada só para mim, o controle fica em zero', () => {
    useUserAudioStore.getState().toggleMuted(streamAudioKey('u1'))
    const html = renderToStaticMarkup(<StreamVolume userId="u1" />)
    expect(html).toContain('value="0"')
    expect(html).toContain('Ouvir transmissão')
  })
})
