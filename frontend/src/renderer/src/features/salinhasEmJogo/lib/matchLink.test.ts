import { describe, expect, it } from 'vitest'
import { matchIdFromLink, matchIdInMessage } from './matchLink'

const ID = '6f1c1b7e-8a5e-4a51-9f2a-111111111111'

describe('matchLink', () => {
  it('acha o id no caminho /salinhas/<id>', () => {
    expect(matchIdFromLink(`https://salinha.app/salinhas/${ID}`)).toBe(ID)
    expect(matchIdFromLink(`http://localhost:5173/salinhas/${ID}/`)).toBe(ID)
    expect(matchIdFromLink('https://salinha.app/salinhas/abc')).toBeNull()
    expect(matchIdFromLink(`ftp://x/salinhas/${ID}`)).toBeNull()
    expect(matchIdFromLink('não é link')).toBeNull()
  })

  it('pega o link de dentro da mensagem do bot', () => {
    expect(matchIdInMessage(`Presença confirmada em **CS2**.\n\nhttps://salinha.app/salinhas/${ID}`)).toBe(ID)
    expect(matchIdInMessage('sem link nenhum')).toBeNull()
  })
})
