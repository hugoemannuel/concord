import { describe, expect, it } from 'vitest'
import type { Aviso } from '../api/avisos'
import {
  avisoBadgeLabel,
  avisoConfirmCopy,
  avisoInputFromDraft,
  avisoSeenId,
  avisoStatus,
  avisoTargetSummary,
  destinationTarget,
  draftProblem,
  EMPTY_DRAFT,
  nextAviso,
  resolveTarget
} from './avisos'

const now = new Date('2026-12-11T12:00:00Z')
const aviso = (id: string, over: Partial<Aviso> = {}): Aviso => ({
  id,
  title: 'Oi',
  text: 'Tudo certo?',
  image_url: '',
  button_label: '',
  button_target: '',
  created_at: '2026-12-11T10:00:00Z',
  expires_at: '2026-12-14T10:00:00Z',
  ...over
})

describe('nextAviso', () => {
  it('o mais antigo que este aparelho ainda não viu', () => {
    const [a, b] = [aviso('a'), aviso('b')]
    expect(nextAviso([a, b], [], now)).toBe(a)
    expect(nextAviso([a, b], [avisoSeenId('a')], now)).toBe(b)
    expect(nextAviso([a], [avisoSeenId('a')], now)).toBeNull()
  })

  it('vencido com o app aberto não aparece', () => {
    expect(nextAviso([aviso('a', { expires_at: '2026-12-11T12:00:00Z' })], [], now)).toBeNull()
  })
})

describe('resolveTarget', () => {
  it('telas do app e link https', () => {
    expect(resolveTarget('app:ranking')).toEqual({ kind: 'route', path: '/ranking' })
    expect(resolveTarget('app:servidores')).toEqual({ kind: 'route', path: '/ranking?aba=servidores' })
    expect(resolveTarget('app:apoio')).toEqual({ kind: 'apoio' })
    expect(resolveTarget('https://exemplo.com/a')).toEqual({ kind: 'url', url: 'https://exemplo.com/a' })
    expect(resolveTarget('https://meu.test/proposals', ['https://meu.test'])).toEqual({ kind: 'route', path: '/proposals' })
  })

  it('sem botão, tela que esta versão não conhece ou esquema perigoso: nada', () => {
    for (const t of ['', 'app:nova-tela', 'app:toString', 'javascript:alert(1)', 'http://exemplo.com', 'https://']) {
      expect(resolveTarget(t)).toBeNull()
    }
  })
})

describe('rascunho', () => {
  const draft = { ...EMPTY_DRAFT, title: 'Oi', text: 'Tudo certo?' }

  it('sem título ou texto não envia', () => {
    expect(draftProblem(EMPTY_DRAFT)).toBe('Escreva o título.')
    expect(draftProblem({ ...draft, text: ' ' })).toBe('Escreva o texto.')
    expect(draftProblem(draft)).toBeNull()
  })

  it('botão precisa de rótulo e, no link, de um endereço https', () => {
    expect(draftProblem({ ...draft, destination: 'app:ranking' })).toBe('Escreva o texto do botão.')
    const link = { ...draft, destination: 'link', buttonLabel: 'Abrir' }
    expect(draftProblem({ ...link, link: 'http://x.com' })).toBe('O link precisa começar com https://.')
    expect(draftProblem({ ...link, link: ' https://x.com ' })).toBeNull()
    expect(destinationTarget({ ...link, link: ' https://x.com ' })).toBe('https://x.com')
    expect(destinationTarget({ ...draft, destination: 'app:ranking' })).toBe('app:ranking')
    expect(destinationTarget(draft)).toBe('')
  })
})

describe('avisoStatus', () => {
  it('no ar, vencido ou encerrado', () => {
    expect(avisoStatus(aviso('a'), now)).toBe('live')
    expect(avisoStatus(aviso('a', { expires_at: '2026-12-11T11:00:00Z' }), now)).toBe('expired')
    expect(avisoStatus(aviso('a', { ended_at: '2026-12-11T11:00:00Z' }), now)).toBe('ended')
  })
})

describe('destinatário do aviso', () => {
  const base = { ...EMPTY_DRAFT, title: 'Ação necessária', text: 'Troque sua foto.' }

  it('exige escolher usuário ou servidor quando o escopo não é todos', () => {
    expect(draftProblem({ ...base, target: { type: 'usuario', id: '', label: '' } })).toBe('Escolha um usuário.')
    expect(draftProblem({ ...base, target: { type: 'servidor', id: '', label: '' } })).toBe('Escolha um servidor.')
    expect(draftProblem({ ...base, target: { type: 'usuario', id: 'u1', label: '@ana' } })).toBeNull()
    expect(draftProblem({ ...base, target: { type: 'servidor', id: 's1', label: 'Clube' } })).toBeNull()
  })

  it('monta payload com target_type e target_id', () => {
    expect(avisoInputFromDraft({ ...base, target: { type: 'usuario', id: 'u1', label: '@ana' } })).toMatchObject({
      title: 'Ação necessária',
      text: 'Troque sua foto.',
      target_type: 'usuario',
      target_id: 'u1',
      button_label: '',
      button_target: ''
    })
    expect(avisoInputFromDraft(base)).toMatchObject({ target_type: 'todos', target_id: '' })
  })

  it('gera selo discreto, resumo no histórico e textos de confirmação', () => {
    expect(avisoBadgeLabel({ target_type: 'todos' })).toBeNull()
    expect(avisoBadgeLabel({ target_type: 'usuario', target_label: '@ana' })).toBe('Aviso da equipe')
    expect(avisoBadgeLabel({ target_type: 'servidor', target_label: 'Clube' })).toBe('Aviso para Clube')
    expect(avisoBadgeLabel({ target_type: 'servidor' })).toBe('Aviso para o servidor')

    expect(avisoTargetSummary({ target_type: 'todos' })).toBe('Todos')
    expect(avisoTargetSummary({ target_type: 'usuario', target_label: '@ana' })).toBe('@ana')
    expect(avisoTargetSummary({ target_type: 'usuario' })).toBe('Usuário')
    expect(avisoTargetSummary({ target_type: 'servidor', target_label: 'Clube' })).toBe('Servidor: Clube')
    expect(avisoTargetSummary({ target_type: 'servidor' })).toBe('Servidor')

    expect(avisoConfirmCopy({ type: 'todos' }).heading).toBe('Enviar para todo mundo?')
    expect(avisoConfirmCopy({ type: 'usuario', id: 'u1', label: '@ana' }).heading).toBe('Enviar aviso para @ana?')
    expect(avisoConfirmCopy({ type: 'servidor', id: 's1', label: 'Clube' }).heading).toBe('Enviar aviso para Clube?')
  })
})
