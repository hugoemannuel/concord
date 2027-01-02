import { describe, expect, it } from 'vitest'
import { voiceChatRange, voiceChatWidth } from './voiceChatWidth'

describe('largura do chat ao lado da chamada', () => {
  it('sem escolha, a de sempre: um terço da janela, entre 288 e 416 px', () => {
    expect(voiceChatWidth(null, 1000, 240)).toBe(320)
    expect(voiceChatWidth(null, 1920, 240)).toBe(416)
    expect(voiceChatWidth(null, 768, 240)).toBe(288)
  })
  it('escolhida, vale a escolhida, sem espremer a chamada além do mínimo', () => {
    expect(voiceChatWidth(600, 1920, 240)).toBe(600)
    expect(voiceChatWidth(600, 1100, 240)).toBe(1100 - 72 - 240 - 360)
  })
  it('limites do arrasto', () => {
    expect(voiceChatRange(1920, 240)).toEqual({ min: 288, max: 800 })
    expect(voiceChatRange(800, 240)).toEqual({ min: 288, max: 288 })
  })
})
