import { describe, expect, it } from 'vitest'
import { pushToTalkHint, talkKeyNotes } from './pushToTalkCopy'

const prefs = { mode: 'push' as const, binding: 'V', releaseMs: 200 }
const idle = { prefs, open: false, muted: false }

describe('pushToTalkHint', () => {
  it('na detecção de voz não aparece', () => {
    expect(pushToTalkHint({ ...idle, prefs: { ...prefs, mode: 'voice' } })).toBe('hidden')
  })

  it('sem tecla, avisa; com tecla, diz qual; apertada, diz que abriu', () => {
    expect(pushToTalkHint({ ...idle, prefs: { ...prefs, binding: null } })).toBe('no-key')
    expect(pushToTalkHint(idle)).toBe('idle')
    expect(pushToTalkHint({ ...idle, open: true })).toBe('open')
  })

  it('o mudo vence: apertar não abre', () => {
    expect(pushToTalkHint({ ...idle, open: true, muted: true })).toBe('muted')
    expect(pushToTalkHint({ ...idle, muted: true })).toBe('muted')
  })
})

describe('talkKeyNotes', () => {
  const at = { binding: 'F8', hook: 'ok' as const, desktop: true, mac: false }

  it('sem tecla, só o aviso para escolher', () => {
    expect(talkKeyNotes({ ...at, binding: null })).toEqual([
      { warning: true, text: expect.stringContaining('Escolha uma tecla') }
    ])
  })

  it('no navegador diz que só vale com a aba em foco', () => {
    expect(talkKeyNotes({ ...at, desktop: false, hook: null })[0].text).toContain('esta aba')
  })

  it('no desktop diz se vale no jogo e, se não vale, por quê', () => {
    expect(talkKeyNotes(at)[0]).toMatchObject({ warning: false })
    expect(talkKeyNotes({ ...at, hook: 'key' })[0]).toMatchObject({ warning: true })
    expect(talkKeyNotes({ ...at, hook: 'system' })[0].text).not.toContain('Acessibilidade')
    expect(talkKeyNotes({ ...at, hook: 'system', mac: true })[0].text).toContain('Acessibilidade')
  })

  it('enquanto o main não responde não promete nada', () => {
    expect(talkKeyNotes({ ...at, hook: null })).toEqual([])
    expect(talkKeyNotes({ ...at, hook: 'off' })).toEqual([])
  })

  it('tecla que escreve avisa que não abre num campo de texto', () => {
    expect(talkKeyNotes({ ...at, binding: 'V' })).toHaveLength(2)
    expect(talkKeyNotes({ ...at, binding: 'Mouse3' })).toHaveLength(1)
  })
})
