import { describe, expect, it } from 'vitest'
import type { ForumSettings } from '../api/forum'
import { canPublish, cleanTags, forumErrorText, keepTags, replyLabel, tagsOf, tagsRefused, toggleTag } from './forumRules'

const settings = (extra: Partial<ForumSettings> = {}): ForumSettings => ({
  channel_id: 'f1', guidelines: '', default_sort: 'activity', require_tag: false,
  tags: [{ id: 'a', name: 'Dúvida', emoji: '' }, { id: 'b', name: 'Aviso', emoji: '' }],
  ...extra
})

describe('canPublish', () => {
  const draft = { title: 'Oi', content: 'texto', tagIds: [] as string[], attachments: 0, uploading: false }
  it.each([
    ['completo', {}, {}, true],
    ['sem título', { title: '  ' }, {}, false],
    ['sem texto nem anexo', { content: ' ' }, {}, false],
    ['só com anexo', { content: '', attachments: 1 }, {}, true],
    ['anexo ainda subindo', { uploading: true }, {}, false],
    ['etiqueta obrigatória e nenhuma escolhida', {}, { require_tag: true }, false],
    ['etiqueta obrigatória num fórum sem etiquetas', {}, { require_tag: true, tags: [] }, true],
    ['etiqueta obrigatória escolhida', { tagIds: ['a'] }, { require_tag: true }, true]
  ])('%s', (_, d, s, want) => {
    expect(canPublish({ ...draft, ...d }, settings(s))).toBe(want)
  })
})

describe('etiquetas', () => {
  it('marca, desmarca e para em 5', () => {
    expect(toggleTag(['a'], 'b')).toEqual(['a', 'b'])
    expect(toggleTag(['a', 'b'], 'a')).toEqual(['b'])
    expect(toggleTag(['1', '2', '3', '4', '5'], '6')).toEqual(['1', '2', '3', '4', '5'])
  })

  it('escolha de uma etiqueta que foi apagada cai', () => {
    expect(keepTags(settings(), ['sumiu', 'b'])).toEqual(['b'])
    expect(keepTags(undefined, ['b'])).toEqual([])
  })

  it('as do post na ordem do fórum; apagada não aparece', () => {
    expect(tagsOf(settings(), ['b', 'sumiu', 'a']).map((t) => t.name)).toEqual(['Dúvida', 'Aviso'])
    expect(tagsOf(undefined, ['a'])).toEqual([])
  })

  it('o que vai salvar: nome aparado, linha vazia fora, id só das que existem', () => {
    expect(cleanTags([{ key: 'a', id: 'a', name: ' Dúvida ', emoji: '😀' }, { key: 'n', name: 'Nova', emoji: '' }, { key: 'v', name: ' ', emoji: '' }])).toEqual({
      ok: true,
      tags: [{ id: 'a', name: 'Dúvida', emoji: '😀' }, { name: 'Nova', emoji: '' }]
    })
  })

  it('esvaziar o nome de uma que existe não a remove sem querer', () => {
    expect(cleanTags([{ key: 'a', id: 'a', name: ' ', emoji: '' }])).toEqual({
      ok: false,
      error: 'Dê um nome à etiqueta ou use o botão de remover.'
    })
  })

  it('nome repetido (sem olhar maiúsculas) é avisado antes de ir ao servidor', () => {
    expect(cleanTags([{ key: '1', name: 'Aviso', emoji: '' }, { key: '2', name: 'aviso', emoji: '' }])).toEqual({
      ok: false,
      error: 'Há duas etiquetas com o nome "aviso".'
    })
  })
})

describe('textos', () => {
  it('respostas', () => {
    expect(replyLabel(0)).toBe('Sem respostas')
    expect(replyLabel(1)).toBe('1 resposta')
    expect(replyLabel(1200)).toBe('1.200 respostas')
  })

  it('recusado por causa das etiquetas', () => {
    expect(tagsRefused({ code: 'invalid_tags' })).toBe(true)
    expect(tagsRefused({ code: 'slowmode' })).toBe(false)
    expect(tagsRefused(null)).toBe(false)
  })

  it('erros do fórum e, sem código dele, os do tópico', () => {
    expect(forumErrorText({ code: 'tag_required' }, 'x')).toBe('Escolha pelo menos uma etiqueta.')
    expect(forumErrorText({ code: 'invalid_name' }, 'x')).toBe('O título precisa ter de 1 a 100 caracteres.')
    expect(forumErrorText({ code: 'too_many_topics' }, 'x')).toMatch(/muitos/)
    expect(forumErrorText({}, 'Falhou.')).toBe('Falhou.')
  })
})
