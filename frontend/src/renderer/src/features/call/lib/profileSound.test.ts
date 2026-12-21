import { describe, expect, it } from 'vitest'
import {
  chooseCallSound,
  otherUserOf,
  profileSoundSrc,
  soundKindOfEvent,
  withSound,
  type CallSoundUser,
  type CallView
} from './profileSound'

const SOUND = '/api/entrance-sounds/0b6e7a52-3c1f-4c47-9d0e-2f6a8b1c4d5e'
const EXIT = '/api/exit-sounds/0b6e7a52-3c1f-4c47-9d0e-2f6a8b1c4d5e'
const LIVE = '/api/live-sounds/0b6e7a52-3c1f-4c47-9d0e-2f6a8b1c4d5e'
const inCall: CallView = { callId: 'call-1', type: 'channel', status: 'active' }
const joined = (
  user: Record<string, unknown>,
  callId = 'call-1'
): { type: string; payload: unknown } => ({
  type: 'call:joined',
  payload: { call_id: callId, user }
})

describe('profileSoundSrc', () => {
  it('desktop: a URL salva ganha a origem do servidor', () => {
    expect(profileSoundSrc('entrance', SOUND, 'https://salinha.app/api')).toBe(
      `https://salinha.app${SOUND}`
    )
  })

  it('navegador: mesma origem, a URL fica como está', () => {
    expect(profileSoundSrc('entrance', SOUND, '/api')).toBe(SOUND)
  })

  it('só aceita o caminho do som de entrada (nada de URL de fora)', () => {
    for (const url of [
      null,
      undefined,
      '',
      'https://evil.example/som.mp3',
      '/api/profile-media/0b6e7a52-3c1f-4c47-9d0e-2f6a8b1c4d5e',
      '/api/entrance-sounds/../users/me',
      `${SOUND}?x=1`
    ]) {
      expect(profileSoundSrc('entrance', url, '/api')).toBeNull()
    }
  })

  it('som de saída: só o caminho dele (o do som de entrada não serve)', () => {
    expect(profileSoundSrc('exit', EXIT, '/api')).toBe(EXIT)
    expect(profileSoundSrc('exit', SOUND, '/api')).toBeNull()
    expect(profileSoundSrc('entrance', EXIT, '/api')).toBeNull()
  })

  it('som da live: só o caminho dele', () => {
    expect(profileSoundSrc('live', LIVE, '/api')).toBe(LIVE)
    expect(profileSoundSrc('live', EXIT, '/api')).toBeNull()
    expect(profileSoundSrc('exit', LIVE, '/api')).toBeNull()
  })
})

describe('soundKindOfEvent e withSound', () => {
  it('call:joined pede o som de entrada, call:left o de saída; o resto, nenhum', () => {
    expect(soundKindOfEvent('call:joined')).toBe('entrance')
    expect(soundKindOfEvent('call:left')).toBe('exit')
    expect(soundKindOfEvent('call:voice')).toBeNull()
    // O som da live não vem do ouvinte do perfil: quem decide é o screenSounds.
    expect(soundKindOfEvent('call:screen')).toBeNull()
  })

  it('a prévia monta alguém com o som do tipo', () => {
    expect(withSound('entrance', SOUND)).toEqual({ id: '', entrance_sound_url: SOUND })
    expect(withSound('exit', EXIT)).toEqual({ id: '', exit_sound_url: EXIT })
    expect(withSound('live', LIVE)).toEqual({ id: '', live_sound_url: LIVE })
  })
})

describe('otherUserOf', () => {
  const of = (
    event: { type: string; payload: unknown },
    call = inCall,
    me?: string
  ): CallSoundUser | null => otherUserOf(event, 'call:joined', call, me)

  it('alguém entrando na minha call ativa, de canal ou de grupo', () => {
    expect(of(joined({ id: 'ana' }), inCall, 'eu')).toEqual({ id: 'ana' })
    expect(of(joined({ id: 'ana' }), { ...inCall, type: 'group' }, 'eu')).toEqual({ id: 'ana' })
  })

  it('ignora outros eventos, outra call, DM, call não ativa e eu mesmo', () => {
    expect(of({ type: 'call:left', payload: {} }, inCall, 'eu')).toBeNull()
    expect(of(joined({ id: 'ana' }, 'call-2'), inCall, 'eu')).toBeNull()
    expect(of(joined({ id: 'ana' }), { ...inCall, type: 'dm' }, 'eu')).toBeNull()
    expect(of(joined({ id: 'ana' }), { ...inCall, status: 'outgoing' }, 'eu')).toBeNull()
    expect(of(joined({ id: 'eu' }), inCall, 'eu')).toBeNull()
    expect(of(joined({ id: 'ana' }), inCall, undefined)).toBeNull()
  })

  it('payload quebrado não derruba', () => {
    expect(of({ type: 'call:joined', payload: null }, inCall, 'eu')).toBeNull()
    expect(of({ type: 'call:joined', payload: { call_id: 'call-1' } }, inCall, 'eu')).toBeNull()
  })
})

describe('chooseCallSound', () => {
  const opts = { deafened: false, locallyMuted: false, volume: 0.8, apiBase: '/api' }

  it('com som de entrada: toca o da pessoa no volume da mesa de áudio', () => {
    expect(chooseCallSound('entrance', { id: 'ana', entrance_sound_url: SOUND }, opts)).toEqual({
      kind: 'custom',
      src: SOUND,
      volume: 0.8
    })
  })

  it('som de saída: toca o de saída da pessoa, nunca o de entrada', () => {
    const user = { id: 'ana', entrance_sound_url: SOUND, exit_sound_url: EXIT }
    expect(chooseCallSound('exit', user, opts)).toEqual({ kind: 'custom', src: EXIT, volume: 0.8 })
    expect(chooseCallSound('exit', { id: 'ana', entrance_sound_url: SOUND }, opts)).toEqual({
      kind: 'default'
    })
  })

  it('sem som de entrada (ou com URL inválida): som padrão', () => {
    expect(chooseCallSound('entrance', { id: 'ana' }, opts)).toEqual({ kind: 'default' })
    expect(
      chooseCallSound('entrance', { id: 'ana', entrance_sound_url: 'https://x.y/a.mp3' }, opts)
    ).toEqual({ kind: 'default' })
  })

  it('ensurdecido, pessoa silenciada por mim ou volume da mesa zerado: som padrão', () => {
    const user = { id: 'ana', entrance_sound_url: SOUND }
    expect(chooseCallSound('entrance', user, { ...opts, deafened: true })).toEqual({
      kind: 'default'
    })
    expect(chooseCallSound('entrance', user, { ...opts, locallyMuted: true })).toEqual({
      kind: 'default'
    })
    expect(chooseCallSound('entrance', user, { ...opts, volume: 0 })).toEqual({ kind: 'default' })
  })
})
