import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  call: { type: null, serverId: null } as { type: string | null; serverId: string | null },
  servers: { nicknames: { s1: { ana: 'Aninha' }, s2: {} } } as Record<string, unknown>
}))
vi.mock('../../call/store/callStore', () => ({
  useCallStore: (select: (s: unknown) => unknown) => select(mocks.call)
}))
vi.mock('../../servers/store/serverStore', () => ({
  useServerStore: (select: (s: unknown) => unknown) => select(mocks.servers)
}))

import ProfileScope from '../../memberProfiles/components/ProfileScope'
import { useProfileStore } from '../../profile/store/profileStore'
import { useCallNicknames, useServerNickname, useServerNicknames } from '../../servers/hooks/useServerNames'
import FriendNameText from '../components/FriendNameText'
import { useFriendNicknameStore } from '../store/friendNicknameStore'
import { useFriendLook } from './useFriendNames'

// No render de servidor o zustand devolve o estado inicial: o teste muda ele.
const seed = (store: unknown, state: object): void => {
  Object.assign((store as { getInitialState: () => object }).getInitialState(), state)
}

function Probe({ serverId }: { serverId?: string }): React.JSX.Element {
  const look = useFriendLook('ana', { name: 'Ana Souza' })
  const room = useServerNicknames(serverId)
  const one = useServerNickname(serverId, 'ana')
  return <i data-look={look.name} data-nick={look.nicknamed} data-room={room?.ana ?? '-'} data-one={one ?? '-'} />
}
const CallProbe = (): React.JSX.Element => <i>{useCallNicknames()?.ana ?? '-'}</i>

beforeEach(() => {
  useProfileStore.getState().reset()
  seed(useFriendNicknameStore, { nicknames: { ana: 'Prima' } })
  Object.assign(mocks.call, { type: null, serverId: null })
})

describe('apelido de amigo', () => {
  it('fora de servidor vale em listas, DMs e grupos', () => {
    expect(renderToStaticMarkup(<Probe />)).toBe(
      '<i data-look="Prima" data-nick="true" data-room="Prima" data-one="Prima"></i>'
    )
  })

  it('dentro de um servidor nada muda: vale o apelido de lá ou o nome de sempre', () => {
    const inside = (id: string): string =>
      renderToStaticMarkup(
        <ProfileScope serverId={id}>
          <Probe serverId={id} />
        </ProfileScope>
      )
    expect(inside('s1')).toBe('<i data-look="Ana Souza" data-nick="false" data-room="Aninha" data-one="Aninha"></i>')
    expect(inside('s2')).toBe('<i data-look="Ana Souza" data-nick="false" data-room="-" data-one="-"></i>')
  })

  it('na chamada direta vale mesmo com um servidor aberto; na de canal, o do servidor dela', () => {
    const inServer = (): string =>
      renderToStaticMarkup(
        <ProfileScope serverId="s2">
          <CallProbe />
        </ProfileScope>
      )
    expect(inServer()).toBe('<i>-</i>')
    Object.assign(mocks.call, { type: 'dm' })
    expect(inServer()).toBe('<i>Prima</i>')
    Object.assign(mocks.call, { type: 'channel', serverId: 's1' })
    expect(inServer()).toBe('<i>Aninha</i>')
    Object.assign(mocks.call, { type: 'channel', serverId: 's2' })
    expect(inServer()).toBe('<i>-</i>')
  })

  it('o nome na lista sai sem o estilo da pessoa quando é apelido', () => {
    const friend = { id: 'ana', username: 'ana01', display_name: 'Ana Souza', name_style: { font: 'default', effect: 'wave', colors: [] } as never }
    expect(renderToStaticMarkup(<FriendNameText friend={friend} />)).toBe('<span>Prima</span>')
    seed(useFriendNicknameStore, { nicknames: {} })
    expect(renderToStaticMarkup(<FriendNameText friend={friend} />)).toContain('name-wave-ch')
  })
})
