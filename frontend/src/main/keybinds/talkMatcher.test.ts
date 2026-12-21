import { describe, expect, it } from 'vitest'
import type { HookKeyEvent } from './hookMatcher'
import { createTalkMatcher, type TalkMatcher } from './talkMatcher'

const VC = { V: 0x2f, SPACE: 0x39, CTRL_L: 0x1d, CTRL_R: 0x0e1d, KP_1: 0x4f, KP_END: 0xee4f, META_L: 0x0e5b }

const key = (keycode: number, mods: Partial<Omit<HookKeyEvent, 'keycode'>> = {}): HookKeyEvent => ({
  keycode,
  ctrlKey: false,
  altKey: false,
  shiftKey: false,
  metaKey: false,
  ...mods
})

function matcher(binding: string, isMac = false): TalkMatcher {
  const talk = createTalkMatcher(binding, isMac)
  if (!talk) throw new Error(`o hook não conhece ${binding}`)
  return talk
}

describe('createTalkMatcher', () => {
  it('apertar avisa uma vez só, com a repetição do sistema; soltar avisa', () => {
    const talk = matcher('V')
    expect(talk.keydown(key(VC.V))).toBe(true)
    expect(talk.keydown(key(VC.V))).toBeNull()
    expect(talk.keydown(key(VC.V))).toBeNull()
    expect(talk.keyup(key(VC.V))).toBe(false)
  })

  it('soltar avisa sempre: a janela pode ter ficado com um apertar de antes', () => {
    expect(matcher('V').keyup(key(VC.V))).toBe(false)
    expect(matcher('Mouse3').mouseup({ button: 4 })).toBe(false)
  })

  it('no jogo, correr (Shift) ou agachar (Ctrl) não atrapalha a tecla sozinha', () => {
    expect(matcher('V').keydown(key(VC.V, { shiftKey: true, ctrlKey: true }))).toBe(true)
  })

  it('combinação: exige os modificadores e solta com qualquer parte dela', () => {
    const talk = matcher('Ctrl+Space')
    expect(talk.keydown(key(VC.SPACE))).toBeNull()
    expect(talk.keydown(key(VC.SPACE, { ctrlKey: true }))).toBe(true)
    expect(talk.keyup(key(VC.CTRL_L))).toBe(false)
    expect(talk.keydown(key(VC.SPACE, { ctrlKey: true }))).toBe(true)
    expect(talk.keyup(key(VC.CTRL_R))).toBe(false)
  })

  it('no Mac o Ctrl do atalho é o Cmd', () => {
    const talk = matcher('Ctrl+Space', true)
    expect(talk.keydown(key(VC.SPACE, { ctrlKey: true }))).toBeNull()
    expect(talk.keydown(key(VC.SPACE, { metaKey: true }))).toBe(true)
    expect(talk.keyup(key(VC.META_L))).toBe(false)
  })

  it('outra tecla não abre nem solta', () => {
    const talk = matcher('V')
    expect(talk.keydown(key(VC.SPACE))).toBeNull()
    talk.keydown(key(VC.V))
    expect(talk.keyup(key(VC.SPACE))).toBeNull()
    expect(talk.keyup(key(VC.CTRL_L))).toBeNull()
  })

  it('numérico: solta mesmo se o keyup vier com o outro código (Num Lock)', () => {
    const talk = matcher('num1')
    expect(talk.keydown(key(VC.KP_1))).toBe(true)
    expect(talk.keyup(key(VC.KP_END))).toBe(false)
  })

  it('botão do mouse: apertar e soltar o mesmo botão; teclado não conta', () => {
    const talk = matcher('Mouse3')
    expect(talk.mousedown({ button: 5 })).toBeNull()
    expect(talk.mousedown({ button: 4 })).toBe(true)
    expect(talk.mouseup({ button: 5 })).toBeNull()
    expect(talk.keydown(key(VC.V))).toBeNull()
    expect(talk.mouseup({ button: 4 })).toBe(false)
  })

  it('release solta na hora e só avisa se estava apertada', () => {
    const talk = matcher('V')
    expect(talk.release()).toBeNull()
    talk.keydown(key(VC.V))
    expect(talk.release()).toBe(false)
  })

  it('tecla que o hook não conhece: null', () => {
    expect(createTalkMatcher(';', false)).toBeNull()
    expect(createTalkMatcher('isto não é tecla', false)).toBeNull()
  })
})
