import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it } from 'vitest'
import { useFriendNicknameStore } from '../store/friendNicknameStore'
import { usePersonalNoteStore } from '../store/personalNoteStore'
import PersonalNotes from './PersonalNotes'

const seed = (store: unknown, state: object): void => {
  Object.assign((store as { getInitialState: () => object }).getInitialState(), state)
}
const html = (friend = true): string => renderToStaticMarkup(<PersonalNotes userId="ana" friend={friend} />)

beforeEach(() => {
  seed(useFriendNicknameStore, { nicknames: { ana: 'Prima' } })
  seed(usePersonalNoteStore, { notes: { ana: 'deve um café' }, failed: {} })
})

describe('PersonalNotes', () => {
  it('amigo: apelido e nota, com o aviso de que só eu vejo', () => {
    expect(html()).toContain('value="Prima"')
    expect(html()).toContain('>deve um café</textarea>')
    expect(html()).toContain('Só você vê.')
  })

  it('no meu cartão e no de bot não aparece', () => {
    expect(renderToStaticMarkup(<PersonalNotes userId="ana" friend hidden />)).toBe('')
  })

  it('quem não é amigo só tem nota', () => {
    expect(html(false)).not.toContain('Apelido de amigo')
    expect(html(false)).toContain('</textarea>')
  })

  it('antes de a nota chegar o campo fica travado', () => {
    seed(usePersonalNoteStore, { notes: {} })
    expect(html()).toMatch(/<textarea[^>]*disabled/)
    expect(html()).toContain('Carregando…')
  })

  it('se a nota não carregou, não abre um campo vazio por cima dela', () => {
    seed(usePersonalNoteStore, { notes: {}, failed: { ana: true } })
    expect(html()).not.toContain('<textarea')
    expect(html()).toContain('Tentar de novo')
  })

  it('apelido com caractere invisível avisa no campo', () => {
    seed(useFriendNicknameStore, { nicknames: { ana: 'a\u200bb' } })
    expect(html()).toContain('aria-invalid="true"')
    expect(html()).toContain('caracteres invisíveis')
  })
})
