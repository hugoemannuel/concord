import { nextAnnouncement } from './nextAnnouncement'
import { ANNOUNCEMENTS } from './registry'

jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn() }) }))

/** A fila inteira, na ordem em que a pessoa fecha uma e vê a próxima. */
function queue(accountCreatedAt?: string, apoioOpen = false): string[] {
  const seen: string[] = []
  for (;;) {
    const next = nextAnnouncement(ANNOUNCEMENTS, seen, { natalOn: true, apoioOpen, retrospectivaOpen: true, accountCreatedAt })
    if (!next) return seen
    seen.push(next.id)
  }
}

const ALL = ['tema-natal-2026', 'retrospectiva-2026', 'rank-global-servidores', 'servidores-de-jogos', 'cobbleverse-da-salinha', 'salinhas-em-jogo-v2', 'ia-cria-servidores']

describe('fila de anúncios por idade da conta', () => {
  it('conta nova vê só os servidores de jogos, o Salinhas em Jogo e a IA, nesta ordem', () => {
    expect(queue('2026-12-27T03:00:00Z')).toEqual(['servidores-de-jogos', 'salinhas-em-jogo-v2', 'ia-cria-servidores'])
    expect(queue('2027-05-01T12:00:00Z')).toEqual(['servidores-de-jogos', 'salinhas-em-jogo-v2', 'ia-cria-servidores'])
  })

  it('conta de antes das novidades, ou sem data, vê todos como antes', () => {
    expect(queue('2026-12-10T02:59:59Z')).toEqual(ALL)
    expect(queue(undefined)).toEqual(ALL)
  })

  it('o aviso do tema de Natal só aparece com ele em uso', () => {
    expect(nextAnnouncement(ANNOUNCEMENTS, [], { natalOn: false, apoioOpen: false, retrospectivaOpen: true })?.id).toBe('retrospectiva-2026')
  })

  it('o apoio entra depois do rank, para qualquer conta, só com a campanha aberta', () => {
    expect(queue(undefined, true)).toEqual([...ALL.slice(0, 3), 'campanha-apoio-coracao', ...ALL.slice(3)])
    expect(queue('2027-05-01T12:00:00Z', true)[0]).toBe('campanha-apoio-coracao')
  })

  it('a retrospectiva só some para conta criada a partir de 27/12', () => {
    expect(queue('2026-12-27T02:59:59Z')).toEqual(['retrospectiva-2026', 'servidores-de-jogos', 'salinhas-em-jogo-v2', 'ia-cria-servidores'])
  })

  it('a atividade do celular vem antes de todos, só onde ela existe', () => {
    const ctx = { natalOn: true, apoioOpen: true, retrospectivaOpen: true, accountId: 'u1' }
    expect(nextAnnouncement(ANNOUNCEMENTS, [], { ...ctx, phoneActivity: true, accountCreatedAt: '2027-05-01T12:00:00Z' })?.id).toBe('atividade-no-celular')
    expect(nextAnnouncement(ANNOUNCEMENTS, [], { ...ctx, phoneActivity: false })?.id).toBe('tema-natal-2026')
  })
})
