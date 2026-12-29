import { ApiError } from '../../../shared/api/client'
import {
  categoriesForTarget,
  categoryLabel,
  destinationNote,
  destinationsForTarget,
  isSensitiveCategory,
  REPORT_MAX_DETAILS,
  reportBadge,
  reportErrorMessage,
  reportTitle,
  type ReportModalTarget,
  validateReportForm
} from './reportMeta'

const message: ReportModalTarget = { kind: 'message', messageId: 'm1', authorId: 'u2', authorName: 'Bia' }
const profile: ReportModalTarget = { kind: 'profile', userId: 'u2', displayName: 'Bia' }
const conduct: ReportModalTarget = { kind: 'server', focus: 'conduct', serverId: 's1', name: 'Clube' }
const look: ReportModalTarget = { ...conduct, focus: 'look' }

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
    expect(categoriesForTarget(message).some((c) => c.id === 'explicit_content')).toBe(true)
    expect(categoriesForTarget(profile).some((c) => c.id === 'explicit_avatar')).toBe(true)
    expect(categoryLabel('harassment')).toBe('Assédio ou ofensas')
    expect(categoryLabel('explicit_avatar')).toBe('Avatar ou banner explícito / gore')
    expect(categoryLabel('desconhecida')).toBe('desconhecida')
  })

  it('servidor: conduta e aparência têm motivos próprios e vão só para a Salinha', () => {
    expect(categoriesForTarget(conduct).map((c) => c.id)).toContain('harassment')
    expect(categoriesForTarget(look).map((c) => c.id)).toEqual(['server_icon', 'server_banner', 'server_name', 'other'])
    expect(categoryLabel('server_banner')).toBe('Capa inapropriada')
    expect(isSensitiveCategory('server_icon')).toBe(true)
    for (const target of [conduct, look]) {
      expect(destinationsForTarget(target)).toEqual(['salinha'])
      expect(destinationNote(target)).toContain('não vê quem denunciou')
    }
    expect([message, profile, conduct, look].map(reportTitle)).toEqual([
      'Denunciar mensagem',
      'Denunciar perfil',
      'Denunciar servidor',
      'Denunciar imagem, capa ou nome'
    ])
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
    expect(reportErrorMessage(new ApiError(400, 'x', 'own_server'))).toBe('Você não pode denunciar o seu próprio servidor.')
    expect(reportErrorMessage(new Error('network'))).toBe('Não foi possível enviar a denúncia.')
  })

  it('selo: a punição valendo vem antes do aviso em andamento, que vem antes do status', () => {
    expect(reportBadge({ status: 'open' })).toEqual({ label: 'Em aberto', tone: 'warning' })
    expect(reportBadge({ status: 'open', notice_state: 'replied' }).label).toBe('Explicação recebida')
    expect(reportBadge({ status: 'resolved', notice_state: 'waiting' }).label).toBe('Resolvida')
    expect(reportBadge({ status: 'resolved', notice_state: 'waiting', punishment: 'banimento' }).label).toBe('Conta banida')
  })
})
