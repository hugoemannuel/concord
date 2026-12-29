import { describe, expect, it } from 'vitest'
import { buildAdminMatchPath } from '../api/adminSalinhas'
import {
  matchKindLabel,
  matchServersText,
  matchSlotSummary,
  matchStatusLabel,
  validateModerationReason
} from './adminSalinhas'

describe('adminSalinhas lib', () => {
  it('monta os rótulos de status e tipo', () => {
    expect(matchStatusLabel('open')).toBe('Aberta')
    expect(matchStatusLabel('cancelled')).toBe('Cancelada')
    expect(matchStatusLabel('ended')).toBe('Encerrada')
    expect(matchKindLabel('vagas')).toBe('Vagas')
    expect(matchKindLabel('duelo')).toBe('Duelo')
  })

  it('monta o resumo dos servidores e vagas', () => {
    const server = { id: 's1', name: 'Toca', icon_url: null }
    const challenger = { id: 's2', name: 'Clã', icon_url: null }
    expect(matchServersText({ kind: 'vagas', server, challenger: null })).toBe('Toca')
    expect(matchServersText({ kind: 'duelo', server, challenger })).toBe('Toca vs Clã')
    expect(
      matchSlotSummary({ kind: 'vagas', team_size: 10, seats_taken: 4, seats_placeholder: 5 })
    ).toBe('9/10')
    expect(
      matchSlotSummary({ kind: 'duelo', team_size: 5, seats_taken: 4, seats_placeholder: 0 })
    ).toBe('4/10')
  })

  it('valida o motivo obrigatório da moderação', () => {
    expect(validateModerationReason('   ')).toBe('Informe o motivo da moderação.')
    expect(validateModerationReason('a'.repeat(201))).toBe('O motivo pode ter até 200 caracteres.')
    expect(validateModerationReason('conteúdo impróprio')).toBeNull()
  })

  it('monta a URL da busca com filtros', () => {
    expect(buildAdminMatchPath({})).toBe('/api/admin/salinhas')
    expect(buildAdminMatchPath({ q: ' valorant ', status: 'open', kind: 'duelo', page: 2 })).toBe(
      '/api/admin/salinhas?q=valorant&status=open&kind=duelo&pagina=2'
    )
  })
})
