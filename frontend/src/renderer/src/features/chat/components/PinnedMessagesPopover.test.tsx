import { beforeEach, describe, expect, it, vi } from 'vitest'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

vi.mock('../../servers/hooks/useServerNames', () => ({
  useServerNicknames: () => undefined,
  useServerMemberColor: () => undefined
}))
vi.mock('./MessageAttachments', () => ({ default: () => null }))
vi.mock('./MessageSticker', () => ({ default: () => null }))
vi.mock('./MessageGif', () => ({ default: () => null }))
vi.spyOn(React, 'useSyncExternalStore').mockImplementation((_subscribe, getSnapshot) => getSnapshot())

import type { PinnedMessage } from '../api/messages'
import { usePinStore } from '../store/pinStore'
import PinnedMessagesPopover from './PinnedMessagesPopover'

const pin = {
  id: 'm1',
  author_id: 'ana',
  author: { id: 'ana', username: 'ana', display_name: 'Ana' },
  content: 'Regras da casa',
  created_at: '2026-12-21T12:00:00Z',
  pinned_at: '2026-12-21T12:05:00Z'
} as PinnedMessage

const render = (canModerate = false): string =>
  renderToStaticMarkup(<PinnedMessagesPopover channelId="c1" canModerate={canModerate} onClose={() => {}} />)

beforeEach(() => usePinStore.setState({ pinsByChannel: {}, loadingByChannel: {} }))

describe('PinnedMessagesPopover', () => {
  it('lista as fixadas; só quem modera desafixa', () => {
    usePinStore.setState({ pinsByChannel: { c1: [pin] } })
    expect(render()).toContain('Regras da casa')
    expect(render()).not.toContain('Desafixar')
    expect(render(true)).toContain('Desafixar')
  })

  it('primeira carga mostra o esqueleto; sem nenhuma, o aviso', () => {
    usePinStore.setState({ loadingByChannel: { c1: true } })
    expect(render()).not.toContain('Nenhuma mensagem fixada ainda')
    usePinStore.setState({ loadingByChannel: {}, pinsByChannel: { c1: [] } })
    expect(render()).toContain('Nenhuma mensagem fixada ainda')
  })
})
