import { describe, expect, it } from 'vitest'
import {
  micOpen,
  micVoiceActivity,
  normalizePushToTalk,
  PUSH_TO_TALK_DEFAULTS,
  talkKeyRefusal,
  pushToTalkOn,
  wantedTalkKey
} from './pushToTalk'

const push = { mode: 'push' as const, binding: 'V', releaseMs: 200 }

describe('pushToTalkOn', () => {
  it('padrão é a detecção de voz', () => {
    expect(PUSH_TO_TALK_DEFAULTS).toEqual({ mode: 'voice', binding: null, releaseMs: 200 })
    expect(pushToTalkOn(PUSH_TO_TALK_DEFAULTS)).toBe(false)
  })

  it('sem tecla escolhida o modo não vale: ninguém fica mudo sem saber', () => {
    expect(pushToTalkOn({ ...push, binding: null })).toBe(false)
    expect(micOpen({ ...push, binding: null }, false)).toBe(true)
  })

  it('com a tecla: o microfone só abre com ela apertada', () => {
    expect(micOpen(push, false)).toBe(false)
    expect(micOpen(push, true)).toBe(true)
    expect(micOpen({ ...push, mode: 'voice' }, false)).toBe(true)
  })
})

describe('normalizePushToTalk', () => {
  it('mantém o que vale e conserta o resto', () => {
    expect(normalizePushToTalk({ mode: 'push', binding: 'Mouse3', releaseMs: 500 })).toEqual({
      mode: 'push',
      binding: 'Mouse3',
      releaseMs: 500
    })
    expect(normalizePushToTalk({ mode: 'x', binding: 'Mouse0', releaseMs: 'muito' })).toEqual(
      PUSH_TO_TALK_DEFAULTS
    )
    expect(normalizePushToTalk(null)).toEqual(PUSH_TO_TALK_DEFAULTS)
  })

  it('o atraso fica entre 0 e 2000 ms', () => {
    expect(normalizePushToTalk({ releaseMs: -5 }).releaseMs).toBe(0)
    expect(normalizePushToTalk({ releaseMs: 9000 }).releaseMs).toBe(2000)
    expect(normalizePushToTalk({ releaseMs: NaN }).releaseMs).toBe(200)
  })
})

describe('micVoiceActivity', () => {
  const audio = { detectionEnabled: true, sensitivity: 60 }

  it('na detecção de voz, o portão e a sensibilidade são os escolhidos', () => {
    expect(micVoiceActivity(audio, false)).toMatchObject({ gate: true, config: { onDb: -40 } })
    expect(micVoiceActivity({ detectionEnabled: false, sensitivity: 0 }, false)).toMatchObject({
      gate: false,
      config: { onDb: -10 }
    })
  })

  it('no apertar para falar a sensibilidade não corta nada: quem abre é a tecla', () => {
    expect(micVoiceActivity(audio, true).gate).toBe(false)
  })

  it('no apertar para falar, uma sensibilidade baixa não apaga o anel de quem fala', () => {
    expect(micVoiceActivity({ ...audio, sensitivity: 0 }, true).config.onDb).toBe(-40)
    expect(micVoiceActivity({ ...audio, sensitivity: 100 }, true).config.onDb).toBe(-60)
  })
})

describe('wantedTalkKey', () => {
  const now = { prefs: push, status: 'active', testing: false, recording: false }

  it('só escuta a tecla em chamada ou testando nas configurações', () => {
    expect(wantedTalkKey(now)).toBe('V')
    expect(wantedTalkKey({ ...now, status: 'outgoing' })).toBe('V')
    expect(wantedTalkKey({ ...now, status: 'idle' })).toBeNull()
    expect(wantedTalkKey({ ...now, status: 'ringing' })).toBeNull()
    expect(wantedTalkKey({ ...now, status: 'idle', testing: true })).toBe('V')
  })

  it('gravando um atalho, ou na detecção de voz: não escuta', () => {
    expect(wantedTalkKey({ ...now, recording: true })).toBeNull()
    expect(wantedTalkKey({ ...now, prefs: { ...push, mode: 'voice' } })).toBeNull()
  })
})

describe('talkKeyRefusal', () => {
  it('Tab prenderia o foco da tela; no Mac, Caps Lock não avisa quando solta', () => {
    expect(talkKeyRefusal('Tab', false)).toContain('Tab')
    expect(talkKeyRefusal('Shift+Tab', false)).toContain('Tab')
    expect(talkKeyRefusal('Capslock', true)).toContain('Caps Lock')
    expect(talkKeyRefusal('Capslock', false)).toBeNull()
    expect(talkKeyRefusal('V', true)).toBeNull()
    expect(talkKeyRefusal('Mouse3', true)).toBeNull()
  })
})
