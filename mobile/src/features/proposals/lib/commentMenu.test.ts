import { commentMenuGroups } from './commentMenu'

const labels = (author: string, meId: string | null, isTech = false, body = 'oi') =>
  commentMenuGroups({ author_id: author, body }, meId, isTech).flatMap((g) => g.map((i) => i.label))

describe('commentMenuGroups', () => {
  it('no meu: editar e apagar; no dos outros: só reagir, responder e copiar', () => {
    expect(labels('eu', 'eu')).toEqual(['Adicionar reação', 'Responder', 'Copiar texto', 'Editar', 'Excluir comentário'])
    expect(labels('ana', 'eu')).toEqual(['Adicionar reação', 'Responder', 'Copiar texto'])
  })
  it('o time tech apaga o de qualquer pessoa, com o aviso no rótulo, mas não edita', () => {
    expect(labels('ana', 'eu', true)).toEqual(['Adicionar reação', 'Responder', 'Copiar texto', 'Excluir comentário (time tech)'])
  })
  it('só com anexo não há texto para copiar', () => {
    expect(labels('ana', 'eu', false, '')).toEqual(['Adicionar reação', 'Responder'])
  })
})
