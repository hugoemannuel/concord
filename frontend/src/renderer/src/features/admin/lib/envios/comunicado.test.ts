import { describe, expect, it } from 'vitest'
import { ApiError } from '../../../../shared/api/client'
import type { ComunicadoAccount, ComunicadoEnvio } from '../../api/envios/comunicados'
import {
  audienceLabel,
  authorLabel,
  buildInput,
  confirmMatches,
  MAX_TEXT,
  progressPercent,
  resultLabel,
  sendBlocker,
  sendErrorMessage,
  textProblem,
  type ComunicadoDraft
} from './comunicado'

const bia: ComunicadoAccount = { id: 'b', username: 'bia', display_name: 'Bia', avatar_url: '' }
const draft = (over: Partial<ComunicadoDraft> = {}): ComunicadoDraft => ({
  text: 'Oi, gente',
  testedText: 'Oi, gente',
  audience: 'all',
  picked: [],
  ...over
})

describe('textProblem', () => {
  it('não deixa mandar vazio nem maior que uma mensagem', () => {
    expect(textProblem('   ')).toBe('Escreva o texto.')
    expect(textProblem('a'.repeat(MAX_TEXT))).toBeNull()
    expect(textProblem('a'.repeat(MAX_TEXT + 1))).toBe('O texto passa de 4.000 letras.')
  })

  it('conta letras, não unidades do JavaScript (emoji vale uma)', () => {
    expect(textProblem('😀'.repeat(MAX_TEXT))).toBeNull()
  })
})

describe('sendBlocker', () => {
  it('libera o envio só depois do teste do mesmo texto', () => {
    expect(sendBlocker(draft())).toBeNull()
    expect(sendBlocker(draft({ testedText: null }))).toBe('Mande só para você antes de enviar.')
    expect(sendBlocker(draft({ text: 'Oi, gente!' }))).toBe('Mande só para você antes de enviar.')
  })

  it('espaço nas pontas não conta como mudança (o servidor apara)', () => {
    expect(sendBlocker(draft({ text: '  Oi, gente \n' }))).toBeNull()
  })

  it('para algumas pessoas, pede pelo menos uma', () => {
    expect(sendBlocker(draft({ audience: 'list' }))).toBe('Escolha pelo menos uma pessoa.')
    expect(sendBlocker(draft({ audience: 'list', picked: [bia] }))).toBeNull()
  })

  it('texto inválido vem antes de tudo', () => {
    expect(sendBlocker(draft({ text: '' }))).toBe('Escreva o texto.')
  })
})

describe('buildInput', () => {
  it('todas as contas leva o número confirmado e não leva lista; a lista leva os ids', () => {
    expect(buildInput(draft({ picked: [bia] }), 142)).toEqual({
      text: 'Oi, gente',
      all: true,
      to: [],
      confirm_repeat: false,
      expected: 142
    })
    expect(buildInput(draft({ audience: 'list', picked: [bia] }), 142)).toEqual({
      text: 'Oi, gente',
      all: false,
      to: ['b'],
      confirm_repeat: false,
      expected: 0
    })
  })

  it('o texto vai como está: o servidor apara igual ao teste', () => {
    expect(buildInput(draft({ text: ' Oi, gente\n' }), 3).text).toBe(' Oi, gente\n')
  })
})

describe('confirmMatches', () => {
  it('pede o número exato de contas', () => {
    expect(confirmMatches(' 142 ', 142)).toBe(true)
    expect(confirmMatches('141', 142)).toBe(false)
    expect(confirmMatches('', 0)).toBe(false)
  })
})

const envio = (over: Partial<ComunicadoEnvio> = {}): ComunicadoEnvio => ({
  id: 'e1',
  author: { id: 'a', username: 'ana', display_name: 'Ana' },
  via_vps: false,
  text: 'Oi',
  all: true,
  recipients: 142,
  sent: 142,
  failed: [],
  started_at: '2026-12-14T12:00:00Z',
  finished_at: '2026-12-14T12:00:05Z',
  ...over
})

describe('histórico', () => {
  it('para quem foi', () => {
    expect(audienceLabel(envio())).toBe('Todas as contas (142)')
    expect(audienceLabel(envio({ all: false, recipients: 1 }))).toBe('1 pessoa')
    expect(audienceLabel(envio({ all: false, recipients: 3 }))).toBe('3 pessoas')
  })

  it('quem mandou', () => {
    expect(authorLabel(envio())).toBe('Ana')
    expect(authorLabel(envio({ author: { id: 'a', username: 'ana', display_name: '' } }))).toBe('ana')
    expect(authorLabel(envio({ author: null, via_vps: true }))).toBe('VPS')
    expect(authorLabel(envio({ author: null }))).toBe('Conta apagada')
  })

  it('o resultado', () => {
    expect(resultLabel(envio(), null)).toBe('142 receberam')
    expect(resultLabel(envio({ sent: 1, recipients: 1, all: false }), null)).toBe('1 recebeu')
    expect(resultLabel(envio({ sent: 140, failed: ['x', 'y'] }), null)).toBe('140 receberam, 2 sem receber')
    expect(resultLabel(envio({ finished_at: null }), 'e1')).toBe('Enviando…')
    expect(resultLabel(envio({ finished_at: null }), null)).toBe('Sem resultado: o servidor parou no meio')
  })
})

describe('progressPercent', () => {
  it('conta enviados e falhas sobre o total', () => {
    expect(progressPercent({ recipients: 200, sent: 49, failed: 1 })).toBe(25)
    expect(progressPercent({ recipients: 0, sent: 0, failed: 0 })).toBe(0)
  })
})

describe('sendErrorMessage', () => {
  it('traduz cada recusa do servidor', () => {
    expect(sendErrorMessage(new ApiError(409, 'x', 'busy'))).toBe('Já tem um envio em andamento. Espere terminar.')
    expect(sendErrorMessage(new ApiError(428, 'x', 'not_tested'))).toBe('Mande só para você antes de enviar.')
    expect(sendErrorMessage(new ApiError(409, 'x', 'count_changed'))).toContain('O número de contas mudou')
    expect(sendErrorMessage(new ApiError(400, 'texto vazio', 'invalid'))).toBe('O servidor recusou o pedido: texto vazio.')
    expect(sendErrorMessage(new ApiError(429, 'muitos envios'))).toBe('Muitos envios seguidos. Espere um minuto.')
    expect(sendErrorMessage(new Error('rede'))).toBe('Não foi possível enviar. Confira a conexão e tente de novo.')
  })
})
