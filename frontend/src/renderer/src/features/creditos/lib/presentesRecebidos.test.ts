import { describe, expect, it } from 'vitest'
import type { CreditsEntry } from '../api/creditos'
import { giftLine, giftSender, giftsTitle, mergeGifts } from './presentesRecebidos'

const gift = (over: Partial<CreditsEntry>): CreditsEntry => ({
  id: 1,
  kind: 'transferencia_recebida',
  amount_cents: 1000,
  method: '',
  description: '',
  created_at: '2026-12-03T15:00:00Z',
  peer: { id: 'u2', username: 'bia', display_name: 'Bia', avatar_url: '/b.png' },
  message: '',
  ...over
})

describe('presentes recebidos: textos', () => {
  it('título: um ou vários', () => {
    expect(giftsTitle(1)).toBe('Você ganhou um presente!')
    expect(giftsTitle(3)).toBe('Você ganhou 3 presentes!')
  })

  it('a linha: quem enviou e quanto', () => {
    expect(giftLine(gift({}))).toBe('Bia te enviou R$ 10,00 em créditos.')
    expect(giftLine(gift({ kind: 'presente', amount_cents: 2550 }))).toBe(
      'Bia te enviou R$ 25,50 em créditos.'
    )
  })

  it('sem nome de exibição, o usuário', () => {
    expect(giftLine(gift({ peer: { id: 'u2', username: 'bia', display_name: '' } }))).toBe(
      'bia te enviou R$ 10,00 em créditos.'
    )
  })

  it('conta excluída: o texto de quem saiu, com maiúscula no começo da frase', () => {
    expect(giftLine(gift({ peer: null }))).toBe(
      'Alguém que saiu da Salinha te enviou R$ 10,00 em créditos.'
    )
    expect(giftSender(gift({ peer: null }))).toEqual({
      id: null,
      name: 'Alguém que saiu da Salinha',
      avatarUrl: null
    })
  })

  it('quem enviou, para o avatar', () => {
    expect(giftSender(gift({}))).toEqual({ id: 'u2', name: 'Bia', avatarUrl: '/b.png' })
  })
})

describe('mergeGifts', () => {
  it('junta sem repetir, o mais novo primeiro', () => {
    const a = gift({ id: 1 })
    const b = gift({ id: 2 })
    const c = gift({ id: 3 })
    expect(mergeGifts([a, b], [c, b]).map((g) => g.id)).toEqual([3, 2, 1])
    expect(mergeGifts([], [])).toEqual([])
  })
})
