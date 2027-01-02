import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { useResizeGesture } from '../hooks/useResizeGesture'

const bar = vi.hoisted(() => ({ props: null as null | Record<string, unknown> }))
vi.mock('./SplitHandle', () => ({
  default: (props: Record<string, unknown>) => {
    bar.props = props
    return <hr data-valor={String(props.value)} />
  }
}))

// SSR lê o estado atual do zustand (mesmo truque do VoiceChatPanel.test).
vi.spyOn(React, 'useSyncExternalStore').mockImplementation((_subscribe, getSnapshot) =>
  getSnapshot()
)

import { renderToStaticMarkup } from 'react-dom/server'
import { useLiveSizeStore } from '../store/liveSizeStore'
import CallChatSplit from './CallChatSplit'

const render = (): string =>
  renderToStaticMarkup(<CallChatSplit call={<p>palco</p>} chat={<p>conversa</p>} />)

const roomy = (matches: boolean): void =>
  void vi.stubGlobal('window', {
    matchMedia: () => ({ matches, addEventListener: () => {}, removeEventListener: () => {} })
  })

describe('CallChatSplit', () => {
  beforeEach(() => {
    roomy(true)
    useLiveSizeStore.getState().resetSize('split')
  })
  afterEach(() => vi.unstubAllGlobals())

  it('sem escolha, a chamada ocupa tudo e a conversa nem é montada (não marca como lida)', () => {
    const html = render()
    expect(html).toContain('palco')
    expect(html).not.toContain('conversa')
    expect(html).toContain('data-valor="100"')
  })

  it('com a divisória puxada, a conversa fica embaixo da chamada', () => {
    useLiveSizeStore.getState().setSize('split', 0.6)
    const html = render()
    expect(html.indexOf('palco')).toBeLessThan(html.indexOf('data-valor="60"'))
    expect(html.indexOf('data-valor="60"')).toBeLessThan(html.indexOf('conversa'))
  })

  it('janela pequena: só a chamada, sem divisória, mesmo com escolha guardada', () => {
    useLiveSizeStore.getState().setSize('split', 0.6)
    roomy(false)
    expect(render()).not.toMatch(/conversa|data-valor/)
  })

  it('Enter na divisória volta ao padrão', () => {
    useLiveSizeStore.getState().setSize('split', 0.6)
    render()
    const h = bar.props!.handlers as ReturnType<typeof useResizeGesture>
    h.onKeyDown({ key: 'Enter', preventDefault: () => {}, stopPropagation: () => {} } as never)
    expect(useLiveSizeStore.getState().split).toBeNull()
  })
})
