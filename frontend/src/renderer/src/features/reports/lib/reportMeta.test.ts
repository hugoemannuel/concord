import { describe, expect, it } from 'vitest'
import { ApiError } from '../../../shared/api/client'
import { filterQuery } from '../api/reports'
import {
  categoriesForTarget,
  categoryLabel,
  destinationsForTarget,
  isSensitiveCategory,
  reportErrorMessage,
  validateReportForm
} from './reportMeta'

describe('reportMeta', () => {
  it('destinos disponíveis conforme contexto da denúncia', () => {
    expect(
      destinationsForTarget({ kind: 'message', messageId: 'm1', authorId: 'u1', authorName: 'Ana', serverId: 's1' })
    ).toEqual(['server', 'salinha'])
    expect(
      destinationsForTarget({ kind: 'message', messageId: 'm1', authorId: 'u1', authorName: 'Ana' })
    ).toEqual(['salinha'])
    expect(
      destinationsForTarget({ kind: 'profile', userId: 'u1', displayName: 'Ana', serverId: 's1' })
    ).toEqual(['salinha', 'server'])
    expect(destinationsForTarget({ kind: 'profile', userId: 'u1', displayName: 'Ana' })).toEqual(['salinha'])
  })

  it('categorias por tipo de alvo e sinalização de conteúdo sensível', () => {
    expect(categoriesForTarget('message').map((c) => c.id)).toContain('explicit_content')
    expect(categoriesForTarget('profile').map((c) => c.id)).toContain('explicit_avatar')
    expect(isSensitiveCategory('explicit_avatar')).toBe(true)
    expect(isSensitiveCategory('explicit_content')).toBe(true)
    expect(isSensitiveCategory('suspicious_links')).toBe(false)
    expect(categoryLabel('suspicious_links')).toBe('Links suspeitos ou golpe')
  })

  it('valida detalhes obrigatórios para other e limite de 500 caracteres', () => {
    expect(validateReportForm({ category: 'other', details: '   ' })).toBe('Explique o motivo da denúncia')
    expect(validateReportForm({ category: 'other', details: 'motivo real' })).toBeNull()
    expect(validateReportForm({ category: 'harassment', details: '' })).toBeNull()
    expect(validateReportForm({ category: 'harassment', details: 'a'.repeat(501) })).toContain('500')
  })

  it('traduz erros de duplicata, limite e genérico', () => {
    expect(reportErrorMessage(new ApiError(409, 'dup', 'already_reported'))).toBe(
      'Você já enviou uma denúncia para isso e ela está em análise.'
    )
    expect(reportErrorMessage(new ApiError(429, 'rate limit'))).toBe(
      'Muitas denúncias em pouco tempo. Tente novamente mais tarde.'
    )
    expect(reportErrorMessage(new Error('falha de rede'))).toBe('Não foi possível enviar a denúncia.')
  })

  it('monta query string de filtro corretamente', () => {
    expect(filterQuery()).toBe('')
    expect(filterQuery({})).toBe('')
    expect(filterQuery({ status: 'open', target_type: 'message', limit: 20 })).toBe(
      '?status=open&target_type=message&limit=20'
    )
  })
})
