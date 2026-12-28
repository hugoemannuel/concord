import { hasNameVoteLink, isNameVoteLink } from './inviteLink'

describe('link do convite da votação', () => {
  it('vale em qualquer endereço, só com o caminho exato', () => {
    expect(isNameVoteLink('https://s.exemplo/votacao-nome')).toBe(true)
    expect(isNameVoteLink('http://10.0.0.2:8090/votacao-nome/')).toBe(true)
    expect(isNameVoteLink('https://s.exemplo/votacao-nome/outra')).toBe(false)
    expect(isNameVoteLink('ftp://s.exemplo/votacao-nome')).toBe(false)
    expect(isNameVoteLink('nada')).toBe(false)
  })

  it('acha o link no meio do texto do bot', () => {
    expect(hasNameVoteLink('Vote aqui: https://s.exemplo/votacao-nome')).toBe(true)
    expect(hasNameVoteLink('sem link')).toBe(false)
  })
})
