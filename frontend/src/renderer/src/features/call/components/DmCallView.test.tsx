import { beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({ call: {} as Record<string, unknown>, speaking: new Set<string>() }))

vi.mock('../store/callStore', () => ({
  useCallStore: (select: (s: unknown) => unknown) => select(state.call)
}))
vi.mock('../hooks/useSpeaking', () => ({ default: () => state.speaking }))
vi.mock('../lib/callUtils', () => ({ useElapsed: () => 65, formatDuration: () => '01:05' }))
vi.mock('./CallAvatar', () => ({
  default: ({ name, className }: { name: string; className: string }) => (
    <i data-avatar={name} className={className} />
  )
}))
vi.mock('./CallStage', () => ({ default: () => <p>palco</p> }))
vi.mock('./CallControlsDock', () => ({ default: () => <p>controles</p> }))
vi.mock('../../profile/components/StyledName', () => ({
  default: ({ name }: { name: string }) => <b>{name}</b>
}))

import { renderToStaticMarkup } from 'react-dom/server'
import { useFriendNicknameStore } from '../../personalNotes/store/friendNicknameStore'
import DmCallView from './DmCallView'

/** No render de servidor o zustand devolve o estado inicial. */
const nicknames = (map: Record<string, string>): void => {
  useFriendNicknameStore.getInitialState().nicknames = map
}

const html = (): string =>
  renderToStaticMarkup(
    <DmCallView>
      <p>chat</p>
    </DmCallView>
  )

describe('DmCallView', () => {
  beforeEach(() => {
    state.speaking = new Set()
    state.call = {
      status: 'active',
      type: 'dm',
      participants: [{ id: 'ana', username: 'ana', display_name: 'Ana Souza' }],
      startedAt: 1,
      dmMinimized: false,
      muted: false,
      deafened: false,
      localCameraStream: null
    }
  })

  it('só existe em chamada direta com alguém', () => {
    state.call.type = 'channel'
    expect(html()).toBe('')
    Object.assign(state.call, { type: 'dm', participants: [] })
    expect(html()).toBe('')
  })

  it('aberta: o palco e a duração, sem o chat', () => {
    expect(html()).toContain('palco')
    expect(html()).toContain('01:05')
    expect(html()).not.toContain('chat')
  })

  it('minimizada: a barra com a pessoa por cima do chat', () => {
    state.call.dmMinimized = true
    state.speaking = new Set(['ana'])
    expect(html()).toContain('<b>Ana Souza</b>')
    expect(html()).toContain('ring-success')
    expect(html()).toContain('chat')
    expect(html()).not.toContain('palco')
  })

  it('minimizada, com o apelido que dei à pessoa', () => {
    state.call.dmMinimized = true
    nicknames({ ana: 'Prima' })
    expect(html()).toContain('<b>Prima</b>')
    expect(html()).toContain('data-avatar="Prima"')
    nicknames({})
  })

  it('a barra mostra o estado do microfone, da câmera e do áudio', () => {
    Object.assign(state.call, { dmMinimized: true, muted: true, deafened: true, localCameraStream: {} })
    expect(html()).toContain('Ativar Microfone')
    expect(html()).toContain('Ativar Audio')
    expect(html()).toContain('Desligar câmera')
  })

  it('chamando: ainda não dá para ligar a câmera', () => {
    Object.assign(state.call, { dmMinimized: true, status: 'outgoing' })
    expect(html()).toContain('Chamando...')
    expect(html()).toContain('cursor-not-allowed')
  })
})
