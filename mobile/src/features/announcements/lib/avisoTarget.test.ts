import { avisoBadgeLabel, avisoConfirmCopy, avisoTargetSummary, emptyTargetFor, targetProblem } from './avisoTarget'

describe('destinatário do aviso', () => {
  it('trocar o tipo começa sem ninguém escolhido', () => {
    expect(emptyTargetFor('todos')).toEqual({ type: 'todos' })
    expect(emptyTargetFor('servidor')).toEqual({ type: 'servidor', id: '', label: '' })
    expect(targetProblem(emptyTargetFor('todos'))).toBeNull()
    expect(targetProblem(emptyTargetFor('usuario'))).toBe('Escolha um usuário.')
    expect(targetProblem(emptyTargetFor('servidor'))).toBe('Escolha um servidor.')
    expect(targetProblem({ type: 'servidor', id: 's1', label: 'Clube' })).toBeNull()
  })

  it('selo discreto e resumo no histórico (servidor antigo não manda o tipo: todos)', () => {
    expect(avisoBadgeLabel({})).toBeNull()
    expect(avisoBadgeLabel({ target_type: 'usuario', target_label: '@ana' })).toBe('Aviso da equipe')
    expect(avisoBadgeLabel({ target_type: 'servidor', target_label: 'Clube' })).toBe('Aviso para Clube')
    expect(avisoBadgeLabel({ target_type: 'servidor' })).toBe('Aviso para o servidor')
    expect(avisoTargetSummary({})).toBe('Todos')
    expect(avisoTargetSummary({ target_type: 'usuario', target_label: '@ana' })).toBe('@ana')
    expect(avisoTargetSummary({ target_type: 'usuario' })).toBe('Usuário')
    expect(avisoTargetSummary({ target_type: 'servidor', target_label: 'Clube' })).toBe('Servidor: Clube')
    expect(avisoTargetSummary({ target_type: 'servidor' })).toBe('Servidor')
  })

  it('a confirmação diz quem vai receber', () => {
    expect(avisoConfirmCopy({ type: 'todos' }).heading).toBe('Enviar para todo mundo?')
    expect(avisoConfirmCopy({ type: 'usuario', id: 'u1', label: '@ana' })).toEqual({
      heading: 'Enviar aviso para @ana?',
      reach: 'aparece agora para @ana (ou ao abrir o app). Não dá para editar depois de enviado.'
    })
    expect(avisoConfirmCopy({ type: 'servidor', id: 's1', label: 'Clube' }).reach).toContain('quem está online em Clube')
    expect(avisoConfirmCopy({ type: 'usuario', id: 'u1', label: '' }).heading).toBe('Enviar aviso para este usuário?')
    expect(avisoConfirmCopy({ type: 'servidor', id: 's1', label: '' }).heading).toBe('Enviar aviso para este servidor?')
  })
})
