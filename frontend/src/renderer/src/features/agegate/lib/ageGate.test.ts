import { describe, expect, it } from 'vitest'
import { gateDate, gateReason, gateView, isAgeRestrictedError, leaveRoute } from './ageGate'

describe('gateView', () => {
  it('canal comum abre sempre, sem depender do aviso', () => {
    expect(gateView(false, null)).toBe('open')
    expect(gateView(false, { status: 'underage' })).toBe('open')
  })

  it('canal 18+ só abre com a confirmação', () => {
    expect(gateView(true, { status: 'confirmed' })).toBe('open')
    expect(gateView(true, { status: 'none' })).toBe('ask')
    expect(gateView(true, { status: 'underage' })).toBe('underage')
    expect(gateView(true, { status: 'waiting' })).toBe('waiting')
  })

  it('sem saber ainda, espera; se a consulta falhou, pergunta', () => {
    expect(gateView(true, null)).toBe('loading')
    expect(gateView(true, null, true)).toBe('ask')
  })
})

describe('textos', () => {
  it('diz quando dá para confirmar', () => {
    expect(gateDate('2027-01-20T15:00:00Z')).toBe('20/01/2027')
    expect(gateDate(undefined)).toBe('')
    expect(gateReason({ status: 'waiting', available_at: '2027-01-20T15:00:00Z' })).toContain('a partir de 20/01/2027')
    expect(gateReason({ status: 'waiting' })).toContain('depois de 30 dias')
    expect(gateReason({ status: 'underage' })).toContain('menos de 18 anos')
  })
})

describe('leaveRoute', () => {
  const channel = (id: string, extra = {}): { id: string; server_id: string } => ({ id, server_id: 's1', ...extra })

  it('o primeiro canal de texto comum do servidor', () => {
    const channels = [
      channel('voz', { type: 'voice' }),
      channel('adulto', { age_restricted: true }),
      { id: 'outro', server_id: 's2' },
      channel('geral')
    ]
    expect(leaveRoute('s1', channels)).toBe('/servers/s1/channels/geral')
  })

  it('sem nenhum, a Home (voltar para o servidor abriria o aviso de novo)', () => {
    expect(leaveRoute('s1', [channel('adulto', { age_restricted: true })])).toBe('/friends')
  })
})

it('reconhece o erro do servidor pelo código', () => {
  expect(isAgeRestrictedError({ code: 'age_restricted' })).toBe(true)
  expect(isAgeRestrictedError(new Error('x'))).toBe(false)
  expect(isAgeRestrictedError(null)).toBe(false)
})
