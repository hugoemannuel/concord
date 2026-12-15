import { describe, expect, it } from 'vitest'
import { errorMessage, parseDotaId } from './dota'

describe('parseDotaId', () => {
  it('Friend ID ou SteamID64, só números, sem espaço nas pontas', () => {
    expect(parseDotaId('86745912')).toBe('86745912')
    expect(parseDotaId(' 76561198047011640 ')).toBe('76561198047011640')
    expect(parseDotaId('4294967295')).toBe('4294967295')
  })

  it('fora disso, null', () => {
    for (const raw of ['', 'Mugis#BR1', '86 745 912', '-5', '0', '123456789012345678', '1.5']) {
      expect(parseDotaId(raw)).toBeNull()
    }
  })
})

describe('errorMessage', () => {
  it('texto de cada código e o genérico', () => {
    expect(errorMessage('invalid_id')).toBe('Use o Friend ID do Dota (só números) ou o SteamID64.')
    expect(errorMessage('dota_not_found')).toBe('A OpenDota não achou essa conta.')
    expect(errorMessage('disabled')).toBe('A integração com o Dota 2 está desligada no momento.')
    expect(errorMessage('rate_limited')).toBe(
      'A OpenDota pediu uma pausa. Tente de novo em instantes.'
    )
    expect(errorMessage('x')).toBe('Não deu para salvar agora. Tente de novo em instantes.')
    expect(errorMessage()).toBe('Não deu para salvar agora. Tente de novo em instantes.')
  })
})
