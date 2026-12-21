import { describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({ call: null as unknown }))
vi.mock('react-router-dom', () => ({ useNavigate: () => () => {} }))
vi.mock('../store/callStore', () => ({
  useCallStore: (select: (s: unknown) => unknown) => select({})
}))
vi.mock('../store/incomingCallStore', () => ({
  useIncomingCallStore: (select: (s: unknown) => unknown) => select({ call: state.call })
}))
vi.mock('../../personalNotes/hooks/useFriendNames', () => ({
  useFriendNicknames: () => ({ ana: 'Prima' })
}))
vi.mock('./CallAvatar', () => ({ default: ({ name }: { name: string }) => <i data-avatar={name} /> }))
vi.mock('../../friends/components/GroupIcon', () => ({ default: () => <u data-group-icon /> }))
vi.mock('../../profile/components/StyledName', () => ({
  default: ({ name }: { name: string }) => <b>{name}</b>
}))

import { renderToStaticMarkup } from 'react-dom/server'
import IncomingCallModal from './IncomingCallModal'

const ana = { id: 'ana', username: 'ana.s', display_name: 'Ana Souza' }
const html = (): string => renderToStaticMarkup(<IncomingCallModal />)

describe('IncomingCallModal', () => {
  it('nada tocando, nada na tela', () => {
    expect(html()).toBe('')
  })
  it('DM: a pessoa, pelo apelido que dei', () => {
    state.call = { callId: 'c', conversationId: 'd', initiator: ana }
    expect(html()).toContain('<b>Prima</b>')
    expect(html()).toContain('@ana.s')
    expect(html()).toContain('Chamada de voz…')
  })
  it('grupo: o grupo e quem está ligando', () => {
    state.call = { callId: 'c', conversationId: 'g', initiator: ana, group: { name: 'Turma', iconUrl: null } }
    expect(html()).toContain('Turma')
    expect(html()).toContain('Prima está ligando')
    expect(html()).toContain('data-group-icon')
    expect(html()).toContain('aria-label="Aceitar chamada"')
  })
})
