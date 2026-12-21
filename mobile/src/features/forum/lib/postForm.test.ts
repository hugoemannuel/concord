import { postProblem, toggleTag } from './postForm'

const settings = { channel_id: 'f1', guidelines: '', default_sort: 'activity' as const, require_tag: false, tags: [{ id: 'g1', name: 'Bug', emoji: '' }] }
const draft = { title: 'Oi', content: 'texto', tagIds: [], attachments: 0, uploading: false, failed: false }

describe('postProblem', () => {
  it('título e alguma coisa na mensagem bastam', () => {
    expect(postProblem(draft, settings)).toBeNull()
    expect(postProblem({ ...draft, content: '', attachments: 1 }, settings)).toBeNull()
  })

  it.each([
    ['sem título', { title: '  ' }, 'Dê um título ao post.'],
    ['sem mensagem nem anexo', { content: ' ' }, 'Escreva a mensagem ou anexe um arquivo.'],
    ['anexo subindo', { uploading: true }, 'Espere os anexos terminarem de subir.'],
    ['anexo que falhou', { failed: true }, 'Tire o anexo que não subiu.']
  ])('%s', (_name, over, problem) => {
    expect(postProblem({ ...draft, ...over }, settings)).toBe(problem)
  })

  it('etiqueta obrigatória só cobra se o fórum tem alguma', () => {
    expect(postProblem(draft, { ...settings, require_tag: true })).toBe('Escolha pelo menos uma etiqueta.')
    expect(postProblem({ ...draft, tagIds: ['g1'] }, { ...settings, require_tag: true })).toBeNull()
    expect(postProblem(draft, { ...settings, require_tag: true, tags: [] })).toBeNull()
    expect(postProblem(draft, null)).toBeNull()
  })
})

describe('toggleTag', () => {
  it('põe e tira, até 5', () => {
    expect(toggleTag(['a'], 'b')).toEqual(['a', 'b'])
    expect(toggleTag(['a', 'b'], 'a')).toEqual(['b'])
    const full = ['1', '2', '3', '4', '5']
    expect(toggleTag(full, '6')).toBe(full)
  })
})
