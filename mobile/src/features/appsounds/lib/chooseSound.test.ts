import { DEFAULT_APP_SOUNDS } from './choice'
import { APP_SOUND_GROUPS } from './appEvents'
import { chooseSound } from './chooseSound'
import { packSound } from './packs'

const own = '/api/app-sounds/01234567-89ab-cdef-0123-456789abcdef'
const pick = (over: Partial<typeof DEFAULT_APP_SOUNDS>, custom = {}) => chooseSound('join', { ...DEFAULT_APP_SOUNDS, ...over }, custom, 'https://s.co/api')

describe('chooseSound', () => {
  it('o pacote vale para tudo e o ajuste do evento vence', () => {
    expect(pick({ pack: 'cristal' })).toMatchObject({ notes: packSound('cristal', 'join'), gain: 1 })
    expect(pick({ pack: 'cristal', events: { join: 'bolhas' } })).toMatchObject({ notes: packSound('bolhas', 'join') })
  })

  it('sem som, volume zero e áudio próprio', () => {
    expect(pick({ events: { join: 'off' } })).toBeNull()
    expect(pick({ volume: 0 })).toBeNull()
    expect(pick({ volume: 50, events: { join: 'custom' } }, { join: own })).toMatchObject({ uri: `https://s.co${own}`, gain: 0.5 })
  })

  it('trocar o volume ou o pacote não reaproveita o som já preparado', () => {
    const keys = [pick({}), pick({ volume: 150 }), pick({ pack: 'bolhas' }), pick({ events: { join: 'bolhas' } })].map((s) => s?.key)
    expect(new Set(keys).size).toBe(4)
  })

  it('a tela só lista o que o app toca', () => {
    const ids = APP_SOUND_GROUPS.flatMap((g) => g.events.map((e) => e.id))
    expect(ids).toEqual(['ring', 'join', 'leave', 'userJoin', 'userLeave', 'mute', 'unmute', 'deafen', 'undeafen', 'liveStart', 'liveEnd', 'liveJoin', 'lock', 'unlock', 'knock'])
  })
})
