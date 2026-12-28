import type { Aviso } from '../api/avisos'
import { avisoInput, avisoStatus, draftProblem, EMPTY_DRAFT } from './avisoDraft'

const draft = { ...EMPTY_DRAFT, title: 'Oi', text: 'Tudo certo?' }

describe('rascunho do aviso', () => {
  it('sem título ou texto não envia', () => {
    expect(draftProblem(EMPTY_DRAFT)).toBe('Escreva o título.')
    expect(draftProblem({ ...draft, text: ' ' })).toBe('Escreva o texto.')
    expect(draftProblem(draft)).toBeNull()
  })

  it('botão precisa de rótulo e, no link, de um endereço https', () => {
    expect(draftProblem({ ...draft, destination: 'app:ranking' })).toBe('Escreva o texto do botão.')
    const link = { ...draft, destination: 'link', buttonLabel: 'Abrir' }
    for (const bad of ['', 'http://x.com', 'https://', 'javascript:alert(1)']) expect(draftProblem({ ...link, link: bad })).toBe('O link precisa começar com https://.')
    expect(draftProblem({ ...link, link: ' https://x.com ' })).toBeNull()
  })

  it('o pedido leva o destino certo, e sem destino o texto do botão fica de fora', () => {
    expect(avisoInput({ ...draft, destination: 'link', link: ' https://x.com ', buttonLabel: 'Abrir' })).toMatchObject({ button_target: 'https://x.com', button_label: 'Abrir' })
    expect(avisoInput({ ...draft, destination: 'app:ranking', buttonLabel: 'Ver' })).toMatchObject({ button_target: 'app:ranking', button_label: 'Ver' })
    expect(avisoInput({ ...draft, buttonLabel: 'sobrou' })).toEqual({ title: 'Oi', text: 'Tudo certo?', days: 7, button_target: '', button_label: '', target_type: 'todos', target_id: '' })
  })

  it('só para alguém: exige a escolha e o pedido leva quem é', () => {
    expect(draftProblem({ ...draft, target: { type: 'usuario', id: '', label: '' } })).toBe('Escolha um usuário.')
    expect(draftProblem({ ...draft, target: { type: 'servidor', id: '', label: '' } })).toBe('Escolha um servidor.')
    const chosen = { ...draft, target: { type: 'usuario', id: 'u1', label: '@ana' } as const }
    expect(draftProblem(chosen)).toBeNull()
    expect(avisoInput(chosen)).toMatchObject({ target_type: 'usuario', target_id: 'u1' })
  })
})

describe('avisoStatus', () => {
  const now = Date.parse('2026-12-11T12:00:00Z')
  const aviso = (over: Partial<Aviso> = {}): Aviso => ({ expires_at: '2026-12-14T10:00:00Z', ...over }) as Aviso

  it('no ar, vencido ou encerrado', () => {
    expect(avisoStatus(aviso(), now)).toBe('live')
    expect(avisoStatus(aviso({ expires_at: '2026-12-11T11:00:00Z' }), now)).toBe('expired')
    expect(avisoStatus(aviso({ ended_at: '2026-12-11T11:00:00Z' }), now)).toBe('ended')
  })
})
