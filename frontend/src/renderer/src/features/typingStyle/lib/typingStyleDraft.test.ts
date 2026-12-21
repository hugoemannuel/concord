import { describe, expect, it } from 'vitest'
import type { TypingStyleSettings } from '../api/typingStyle'
import { CUSTOM_PHRASE, draftFrom, draftPayload, draftPhrase, limitText, sameDraft } from './typingStyleDraft'

const settings = (over: Partial<TypingStyleSettings> = {}): TypingStyleSettings => ({
  animation: 'onda',
  phrase_id: '',
  text: '',
  animations: ['pontinhos', 'onda'],
  phrases: [{ id: 'textao', text: 'tá escrevendo um textão' }],
  max_text: 40,
  ...over
})

describe('rascunho do digitando', () => {
  it('começa no que está salvo', () => {
    expect(draftFrom(settings())).toEqual({ animation: 'onda', choice: '', text: '' })
    expect(draftFrom(settings({ phrase_id: 'textao' }))).toEqual({ animation: 'onda', choice: 'textao', text: '' })
    expect(draftFrom(settings({ text: 'já vai' }))).toEqual({ animation: 'onda', choice: CUSTOM_PHRASE, text: 'já vai' })
    // Frase pronta que saiu do catálogo: aparece como a padrão, que é o que os outros veem.
    expect(draftFrom(settings({ phrase_id: 'antiga' })).choice).toBe('')
  })

  it('manda a frase pronta ou o texto, nunca os dois', () => {
    expect(draftPayload({ animation: 'onda', choice: 'textao', text: 'sobra' })).toEqual({
      animation: 'onda',
      phrase_id: 'textao',
      text: ''
    })
    expect(draftPayload({ animation: 'onda', choice: CUSTOM_PHRASE, text: ' já vai ' })).toEqual({
      animation: 'onda',
      phrase_id: '',
      text: 'já vai'
    })
  })

  it('a prévia mostra a frase escolhida', () => {
    const { phrases } = settings()
    expect(draftPhrase({ animation: 'onda', choice: '', text: 'x' }, phrases)).toBe('')
    expect(draftPhrase({ animation: 'onda', choice: 'textao', text: '' }, phrases)).toBe('tá escrevendo um textão')
    expect(draftPhrase({ animation: 'onda', choice: CUSTOM_PHRASE, text: '  oi ' }, phrases)).toBe('oi')
  })

  it('o limite conta caractere, não unidade: 40 emojis cabem', () => {
    expect(limitText('🚀'.repeat(41), 40)).toBe('🚀'.repeat(40))
    expect(limitText('oi', 40)).toBe('oi')
  })

  it('igual ao salvo não tem o que salvar', () => {
    const saved = draftFrom(settings({ phrase_id: 'textao' }))
    expect(sameDraft(saved, { ...saved, text: 'digitado e abandonado' })).toBe(true)
    expect(sameDraft(saved, { ...saved, animation: 'pontinhos' })).toBe(false)
    expect(sameDraft(saved, { ...saved, choice: CUSTOM_PHRASE, text: 'oi' })).toBe(false)
  })
})
