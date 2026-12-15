import { ApiError } from '../../../shared/api/client'
import {
  categoriesForTarget,
  categoryLabel,
  destinationsForTarget,
  isSensitiveCategory,
  REPORT_MAX_DETAILS,
  reportErrorMessage,
  validateReportForm
} from './reportMeta'

describe('reportMeta', () => {
  it('destinos: mensagem em servidor oferece servidor e Salinha; DM e desconhecido só Salinha', () => {
    expect(
      destinationsForTarget({ kind: 'message', messageId: 'm1', authorId: 'u2', authorName: 'Bia', serverId: 's1' })
    ).toEqual(['server', 'salinha'])
    expect(destinationsForTarget({ kind: 'message', messageId: 'm1', authorId: 'u2', authorName: 'Bia' })).toEqual([
      'salinha'
    ])
    expect(destinationsForTarget({ kind: 'profile', userId: 'u2', displayName: 'Bia', serverId: 's1' })).toEqual([
      'salinha',
      'server'
    ])
    expect(destinationsForTarget({ kind: 'profile', userId: 'u2', displayName: 'Bia' })).toEqual(['salinha'])
  })

  it('categorias por tipo e rótulos traduzidos', () => {
    expect(categoriesForTarget('message').some((c) => c.id === 'explicit_content')).toBe(true)
    expect(categoriesForTarget('profile').some((c) => c.id === 'explicit_avatar')).toBe(true)
    expect(categoryLabel('harassment')).toBe('Assédio ou ofensas')
    expect(categoryLabel('explicit_avatar')).toBe('Avatar ou banner explícito / gore')
    expect(categoryLabel('desconhecida')).toBe('desconhecida')
  })

  it('identifica categorias sensíveis para aplicar spoiler/blur', () => {
    expect(isSensitiveCategory('explicit_avatar')).toBe(true)
    expect(isSensitiveCategory('explicit_content')).toBe(true)
    expect(isSensitiveCategory('harassment')).toBe(false)
  })

  it('valida "other" obrigatório e limite máximo de detalhes', () => {
    expect(validateReportForm({ category: 'other', details: '   ' })).toBe('Explique o motivo da denúncia')
    expect(validateReportForm({ category: 'other', details: 'Spam pesado' })).toBeNull()
    expect(validateReportForm({ category: 'harassment', details: '' })).toBeNull()
    expect(validateReportForm({ category: 'harassment', details: 'x'.repeat(REPORT_MAX_DETAILS + 1) })).toContain('500')
  })

  it('traduz erros da API de denúncia', () => {
    expect(reportErrorMessage(new ApiError(409, 'dup', 'already_reported'))).toContain('já enviou')
    expect(reportErrorMessage(new ApiError(429, 'slow'))).toContain('Muitas denúncias')
    expect(reportErrorMessage(new Error('network'))).toBe('Não foi possível enviar a denúncia.')
  })
})
