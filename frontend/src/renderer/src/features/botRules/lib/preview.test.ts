import { describe, expect, it } from 'vitest'
import { fillSample, isMessage, previewOf } from './preview'

const ctx = { username: 'bia', displayName: 'Bia', serverName: 'Turma', channelName: 'geral' }

describe('prévia', () => {
  it('troca as variáveis por exemplos', () => {
    expect(fillSample('Oi, {usuario} ({usuario.nome}) de {servidor} em {canal}', ctx)).toBe('Oi, @bia (Bia) de Turma em #geral')
    expect(fillSample('{aleatorio:{usuario.nome}|b} {numero:1-6} {contador:x} {opcao.premio}', ctx)).toBe('Bia 6 1 (premio)')
    expect(fillSample('{nada} { solta } {x:1}', ctx)).toBe('{nada} { solta } {x:1}')
    expect(fillSample('{numero:7}{servidor.membros}{mensagem}{membro.aleatorio}', ctx)).toContain('@alguém')
  })
  it('mostra o cartão sem carregar a imagem de fora', () => {
    const p = previewOf(
      {
        type: 'reply',
        embeds: [
          {
            title: '{servidor}',
            description: 'd',
            author: { name: '{usuario.nome}' },
            footer: { text: 'f' },
            image: { url: 'https://a.com/x.png' },
            fields: [{ name: 'n', value: '{canal}' }]
          }
        ]
      },
      ctx
    )
    expect(p.hasImage).toBe(true)
    expect(p.embeds[0]).toMatchObject({ title: 'Turma', author: { name: 'Bia' }, fields: [{ value: '#geral' }] })
    expect(p.embeds[0].image).toBeUndefined()
  })
  it('a resposta sorteada mostra a primeira frase', () => {
    expect(previewOf({ type: 'random_reply', options: ['', 'oi'] }, ctx).content).toBe('oi')
    expect([isMessage({ type: 'dm' }), isMessage({ type: 'react' })]).toEqual([true, false])
  })
})
