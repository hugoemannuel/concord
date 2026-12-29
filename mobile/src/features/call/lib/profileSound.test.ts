import { profileClip, type SoundListener } from './profileSound'

const ID = '0b6e7a52-3c1f-4c47-9d0e-2f6a8b1c4d5e'
const me: SoundListener = { deafened: false, locallyMuted: false, volume: 0.8, apiBase: 'https://salinha.app/api' }
const ana = { id: 'ana', entrance_sound_url: `/api/entrance-sounds/${ID}`, exit_sound_url: `/api/exit-sounds/${ID}`, live_sound_url: `/api/live-sounds/${ID}` }

describe('profileClip', () => {
  it('cada momento toca o som dele, no volume da mesa', () => {
    expect(profileClip('entrance', ana, me)).toEqual({ src: `https://salinha.app/api/entrance-sounds/${ID}`, volume: 0.8 })
    expect(profileClip('exit', ana, me)?.src).toBe(`https://salinha.app/api/exit-sounds/${ID}`)
    expect(profileClip('live', ana, me)?.src).toBe(`https://salinha.app/api/live-sounds/${ID}`)
  })

  it('ensurdecido, pessoa silenciada por mim ou mesa no zero: o padrão', () => {
    expect(profileClip('entrance', ana, { ...me, deafened: true })).toBeNull()
    expect(profileClip('entrance', ana, { ...me, locallyMuted: true })).toBeNull()
    expect(profileClip('entrance', ana, { ...me, volume: 0 })).toBeNull()
  })

  it('sem som ou com endereço que não é do servidor: o padrão', () => {
    for (const url of [null, undefined, '', 'https://evil.example/som.mp3', `/api/exit-sounds/${ID}`, '/api/entrance-sounds/../users/me', `${ana.entrance_sound_url}?x=1`]) {
      expect(profileClip('entrance', { id: 'ana', entrance_sound_url: url }, me)).toBeNull()
    }
  })
})
