import { describe, expect, it } from 'vitest'
import { hasNameVoteLink, isNameVoteLink, nameVoteLinkClicked } from './inviteLink'

const click = (href: string | null, over = {}) => ({
  href,
  button: 0,
  ctrlKey: false,
  metaKey: false,
  shiftKey: false,
  altKey: false,
  defaultPrevented: false,
  ...over
})

describe('link do convite da votação', () => {
  it('reconhece o caminho /votacao-nome em qualquer servidor', () => {
    expect(isNameVoteLink('https://app-salinha.bhrx.com.br/votacao-nome')).toBe(true)
    expect(isNameVoteLink('http://localhost:8080/votacao-nome/')).toBe(true)
    expect(isNameVoteLink('https://x.com/votacao-nome-falsa')).toBe(false)
    expect(isNameVoteLink('salinha://votacao-nome')).toBe(false)
    expect(isNameVoteLink('não é link')).toBe(false)
  })

  it('acha o link no texto da mensagem', () => {
    expect(hasNameVoteLink('Vote até 15 de dezembro.\n\nhttps://s.exemplo/votacao-nome')).toBe(true)
    expect(hasNameVoteLink('sem link nenhum')).toBe(false)
  })

  it('só o clique simples abre o modal', () => {
    expect(nameVoteLinkClicked(click('https://s.exemplo/votacao-nome'))).toBe(true)
    expect(nameVoteLinkClicked(click('https://s.exemplo/votacao-nome', { ctrlKey: true }))).toBe(false)
    expect(nameVoteLinkClicked(click('https://s.exemplo/votacao-nome', { button: 1 }))).toBe(false)
    expect(nameVoteLinkClicked(click('https://s.exemplo/votacao-nome', { defaultPrevented: true }))).toBe(false)
    expect(nameVoteLinkClicked(click(null))).toBe(false)
    expect(nameVoteLinkClicked(click('https://s.exemplo/outra'))).toBe(false)
  })
})
