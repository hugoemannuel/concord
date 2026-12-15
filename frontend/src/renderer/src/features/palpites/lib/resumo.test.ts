import { describe, expect, it } from 'vitest'
import type { Palpite } from '../api/palpites'
import type { Outlook } from './excedente'
import {
  announcement,
  excessChoices,
  OTHER_EMPTY,
  previewText,
  projectedNote,
  returnedText,
  summaryLines
} from './resumo'

const o = (over: Partial<Outlook> = {}): Outlook => ({
  staked: 500,
  kept: 100,
  returned: 400,
  gain: 100,
  loss: 100,
  unbalanced: true,
  otherEmpty: false,
  ...over
})

const p = { option_a: 'Ganha', option_b: 'Perde' } as Palpite

describe('textos do painel', () => {
  it('resumo do palpite em números líquidos', () => {
    expect(summaryLines(p, 'a', o())).toEqual({
      put: 'Você pôs 500 em Ganha',
      win: 'Se der Ganha: +100 pontos',
      lose: 'Se não der: −100 pontos'
    })
    expect(summaryLines(p, 'b', o({ staked: 1240, gain: 1, loss: 1 }))).toEqual({
      put: 'Você pôs 1.240 em Perde',
      win: 'Se der Perde: +1 ponto',
      lose: 'Se não der: −1 ponto'
    })
  })

  it('as duas escolhas do excesso, com a consequência de cada uma', () => {
    // Aceitar vem primeiro: é o que vale se a pessoa não escolher.
    expect(excessChoices(o(), o({ kept: 500, returned: 0, gain: 100 }))).toEqual([
      {
        value: 'keep',
        title: 'Aceitar o palpite desbalanceado',
        text: 'Você arrisca 500 para ganhar 100.'
      },
      {
        value: 'withdraw',
        title: 'Retirar o excedente',
        text: 'Voltam 400 pontos para você e ficam 100 no palpite.'
      }
    ])
  })

  it('prévia de pôr mais, com o ganho líquido', () => {
    expect(previewText(p, 'a', 50, 120)).toBe(
      'Pondo mais 50: se der Ganha, você ganha +120 pontos.'
    )
  })

  it('o que voltou na trava', () => {
    expect(returnedText(o())).toBe('Voltaram 400 pontos para você. Ficaram 100 no palpite.')
    expect(returnedText(o({ returned: 0 }))).toBeNull()
  })

  it('outro lado vazio', () => {
    expect(OTHER_EMPTY).toBe(
      'Ainda não tem ninguém do outro lado. Sem isso, seus pontos só voltam.'
    )
  })

  it('total que muda se fechar agora', () => {
    expect(projectedNote(500, 100)).toBe('Se fechar agora: 100 pts')
    expect(projectedNote(500, 500)).toBeNull()
  })

  it('o aviso do estado junta o que voltou depois da trava', () => {
    const locked = {
      ...p,
      status: 'locked',
      my: { option: 'a', points: 100, payout: 0 }
    } as Palpite
    expect(announcement(locked, o())).toBe(
      'Palpites fechados. Aguardando o resultado. Voltaram 400 pontos para você. Ficaram 100 no palpite.'
    )
    expect(announcement(locked, o({ returned: 0 }))).toBe(
      'Palpites fechados. Aguardando o resultado.'
    )
    expect(announcement(locked, null)).toBe('Palpites fechados. Aguardando o resultado.')
    expect(announcement({ ...locked, status: 'open' }, o())).toBeNull()
  })
})
