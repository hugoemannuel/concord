import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { useResizeGesture } from '../../call/hooks/useResizeGesture'

const bar = vi.hoisted(() => ({ props: null as null | Record<string, unknown> }))
vi.mock('../../call/components/SplitHandle', () => ({
  default: (props: Record<string, unknown>) => {
    bar.props = props
    return <hr />
  }
}))

// SSR lê o estado atual do zustand (mesmo truque do VoiceChatPanel.test).
vi.spyOn(React, 'useSyncExternalStore').mockImplementation((_subscribe, getSnapshot) =>
  getSnapshot()
)

import { renderToStaticMarkup } from 'react-dom/server'
import { useLiveSizeStore } from '../../call/store/liveSizeStore'
import { useSidebarWidthStore } from '../../../shared/store/sidebarWidthStore'
import VoiceChatColumn from './VoiceChatColumn'

const render = (): string =>
  renderToStaticMarkup(<VoiceChatColumn label="Chat de voz">oi</VoiceChatColumn>)

describe('VoiceChatColumn', () => {
  beforeEach(() => {
    useSidebarWidthStore.setState({ viewport: 1920 })
    useLiveSizeStore.getState().resetSize('chat')
  })

  it('abre na largura de sempre ou na escolhida', () => {
    expect(render()).toContain('--chat-w:416px')
    useLiveSizeStore.getState().setSize('chat', 600)
    expect(render()).toContain('--chat-w:600px')
  })

  it('a divisória fica à esquerda: ← alarga o chat e → devolve espaço à live', () => {
    render()
    const press = (key: string): void => {
      const h = bar.props!.handlers as ReturnType<typeof useResizeGesture>
      const currentTarget = { setAttribute: () => {} }
      h.onKeyDown({ key, currentTarget, preventDefault: () => {}, stopPropagation: () => {} } as never)
      render()
    }
    press('ArrowLeft')
    expect(useLiveSizeStore.getState().chat).toBe(448)
    press('ArrowRight')
    press('ArrowRight')
    expect(useLiveSizeStore.getState().chat).toBe(384)
    press('Enter')
    expect(useLiveSizeStore.getState().chat).toBeNull()
  })
})
