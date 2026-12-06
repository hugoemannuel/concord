import { cardView, invitePlace } from './callInviteCard'

const invite = { call_id: 'c1', channel_id: 'v1', server_name: 'Salinha', channel_name: 'Geral' }

describe('invitePlace', () => {
  it('servidor - canal, ou o que houver', () => {
    expect(invitePlace(invite)).toBe('Salinha - Geral')
    expect(invitePlace({ call_id: 'c1', channel_id: 'v1', channel_name: 'Geral' })).toBe('Geral')
    expect(invitePlace({ call_id: 'c1', channel_id: 'v1' })).toBe('Canal de voz')
  })
})

describe('cardView', () => {
  it('inválido vence tudo', () => {
    expect(cardView({ invite, authorName: 'Ana', isMine: false, validity: 'invalid' })).toEqual({ kind: 'invalid' })
  })
  it('convidado: Abrir espera a validade', () => {
    expect(cardView({ invite, authorName: 'Ana', isMine: false, validity: 'unknown' })).toMatchObject({ title: 'Ana convidou você para a call', button: 'loading' })
    expect(cardView({ invite, authorName: 'Ana', isMine: false, validity: 'valid' })).toMatchObject({ button: 'open' })
  })
  it('quem convidou: sem botão', () => {
    expect(cardView({ invite, authorName: 'Ana', isMine: true, validity: 'valid' })).toMatchObject({ title: 'Você convidou para a call', button: 'none' })
  })
})
