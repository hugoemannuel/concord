import { beforeEach, describe, expect, it, vi } from 'vitest'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

const callState = {
  status: 'idle',
  type: null as string | null,
  channelId: null as string | null,
  callId: null as string | null
}
const uiState = { openServerInviteModal: vi.fn() }

vi.mock('../../call/store/callStore', () => ({
  useCallStore: (sel: (s: typeof callState) => unknown) => sel(callState)
}))
vi.mock('../../../shared/store/uiStore', () => ({
  useUIStore: (sel: (s: typeof uiState) => unknown) => sel(uiState)
}))
vi.mock('../../navigation/components/MobileNavButton', () => ({ default: () => null }))
vi.mock('../../navigation/components/MembersDrawerButton', () => ({ default: () => null }))
vi.mock('../../topics/components/TopicsButton', () => ({ default: () => null }))
vi.mock('../../call/components/InviteFriendsModal', () => ({
  default: (p: { open: boolean; callId: string }) => (
    <div data-convite-call={p.callId} data-aberto={String(p.open)} />
  )
}))
vi.mock('../../chat/components/PinnedMessagesPopover', () => ({ default: () => null }))
vi.mock('../../plugins/components/PluginHeaderButtons', () => ({ default: () => null }))

vi.spyOn(React, 'useSyncExternalStore').mockImplementation((_subscribe, getSnapshot) =>
  getSnapshot()
)

import ChannelBar from './ChannelBar'

function renderBar(over: Partial<React.ComponentProps<typeof ChannelBar>> = {}): string {
  return renderToStaticMarkup(
    <ChannelBar
      serverName="Salinha"
      channelId="v1"
      channel={{ id: 'v1', name: 'Resenha', type: 'voice' } as never}
      canInvite
      canModerate={false}
      {...over}
    />
  )
}

describe('ChannelBar', () => {
  beforeEach(() => {
    Object.assign(callState, { status: 'idle', type: null, channelId: null, callId: null })
    uiState.openServerInviteModal.mockClear()
  })

  it('canal de texto: mantém Convidar (servidor) mesmo conectado em uma call de voz', () => {
    Object.assign(callState, { status: 'active', type: 'channel', channelId: 'v1', callId: 'c1' })
    const html = renderBar({
      channelId: 't1',
      channel: { id: 't1', name: 'geral', type: 'text' } as never
    })
    expect(html).toContain('Convidar')
    expect(html).not.toContain('Convidar para a call')
    expect(html).not.toContain('data-convite-call')
  })

  it('canal de voz em lobby (não conectado): mantém Convidar (servidor)', () => {
    const html = renderBar()
    expect(html).toContain('Convidar')
    expect(html).not.toContain('Convidar para a call')
  })

  it('canal de voz conectado na call ativa: exibe Convidar para a call com a callId', () => {
    Object.assign(callState, { status: 'active', type: 'channel', channelId: 'v1', callId: 'c1' })
    const html = renderBar()
    expect(html).toContain('Convidar para a call')
    expect(html).toContain('data-convite-call="c1"')
  })

  it('canal de voz conectado sem CREATE_INVITE: ainda exibe Convidar para a call', () => {
    Object.assign(callState, { status: 'active', type: 'channel', channelId: 'v1', callId: 'c1' })
    const html = renderBar({ canInvite: false })
    expect(html).toContain('Convidar para a call')
    expect(html).toContain('data-convite-call="c1"')
  })

  it('canal de voz 18+ fechado (channelId undefined): não abre convite da call', () => {
    Object.assign(callState, { status: 'active', type: 'channel', channelId: 'v1', callId: 'c1' })
    const html = renderBar({ channelId: undefined })
    expect(html).toContain('Convidar')
    expect(html).not.toContain('Convidar para a call')
    expect(html).not.toContain('data-convite-call')
  })
})
