import { resyncCall, stateToPeople } from './callResync'
import { useCallSessionStore } from '../store/callSessionStore'
import { useParticipantsStore } from '../store/participantsStore'

const state = {
  call: { id: 'c1', type: 'channel' as const, initiator_id: 'u1', status: 'active' as const },
  participants: [
    { user_id: 'u1', username: 'ana', display_name: 'Ana', muted: true, server_muted: true },
    { user_id: 'me', username: 'eu', display_name: 'Eu' },
    { user_id: 'u3', display_name: 'Caio', deafened: true }
  ]
}

beforeEach(() => {
  useCallSessionStore.getState().reset()
  useParticipantsStore.getState().reset()
})

describe('stateToPeople', () => {
  it('lista os outros participantes com o estado de voz de cada um', () => {
    const { people, voice } = stateToPeople(state, 'me')
    expect(people.map((p) => p.id)).toEqual(['u1', 'u3'])
    expect(voice.u1).toEqual({ muted: true, deafened: false, serverMuted: true, serverDeafened: false })
    expect(voice.u3).toMatchObject({ deafened: true })
  })

  it('quem vem sem nome ganha um nome padrão', () => {
    const { people } = stateToPeople({ ...state, participants: [{ user_id: 'x' }] }, 'me')
    expect(people[0]).toMatchObject({ id: 'x', display_name: 'Usuário', username: '' })
  })
})

describe('resyncCall', () => {
  it('reconstrói os participantes da chamada atual', async () => {
    useCallSessionStore.getState().begin({ callId: 'c1', kind: 'channel', phase: 'active', name: 'Geral' })
    await resyncCall({ getState: jest.fn().mockResolvedValue(state), meId: 'me', onEnded: jest.fn() })
    expect(useParticipantsStore.getState().people).toHaveLength(2)
  })

  it('chamada que acabou durante a queda encerra a sessão', async () => {
    useCallSessionStore.getState().begin({ callId: 'c1', kind: 'channel', phase: 'active', name: 'Geral' })
    const onEnded = jest.fn()
    await resyncCall({ getState: jest.fn().mockResolvedValue({ call: null, participants: [] }), meId: 'me', onEnded })
    expect(onEnded).toHaveBeenCalled()
  })

  it('erro de rede mantém o que já estava', async () => {
    useCallSessionStore.getState().begin({ callId: 'c1', kind: 'channel', phase: 'active', name: 'Geral' })
    const onEnded = jest.fn()
    await resyncCall({ getState: jest.fn().mockRejectedValue(new Error('rede')), meId: 'me', onEnded })
    expect(onEnded).not.toHaveBeenCalled()
  })

  it('sem chamada não consulta nada', async () => {
    const getState = jest.fn()
    await resyncCall({ getState, meId: 'me', onEnded: jest.fn() })
    expect(getState).not.toHaveBeenCalled()
  })
})

describe('stateToPeople: aparência (#482)', () => {
  it('a faixa e a moldura de cada participante seguem para a lista da chamada', () => {
    const look = { nameplate_url: '/api/profile-media/f', avatar_decoration_url: '/api/profile-media/d' }
    const { people } = stateToPeople({ ...state, participants: [{ user_id: 'u1', display_name: 'Ana', ...look }] }, 'me')
    expect(people[0]).toMatchObject(look)
  })
})

// Regressão: o silêncio que um moderador me deu some da lista sem mim, e o Maestro só existe na sala de mídia.
describe('o que a busca do estado não pode perder', () => {
  const mine = { ...state, participants: [...state.participants.slice(0, 1), { user_id: 'me', display_name: 'Eu', server_muted: true }] }

  it('o meu silêncio de servidor vem junto, sem eu entrar na lista dos outros', () => {
    const { people, voice } = stateToPeople(mine, 'me')
    expect(people.map((p) => p.id)).toEqual(['u1'])
    expect(voice.me).toMatchObject({ serverMuted: true })
  })

  it('reconectar mantém o Maestro na chamada', async () => {
    useCallSessionStore.getState().begin({ callId: 'c1', kind: 'channel', phase: 'active', name: 'Geral' })
    useParticipantsStore.getState().upsert({ id: 'bot-music:ch1', username: '', display_name: 'Maestro', is_bot: true })
    useParticipantsStore.getState().upsert({ id: 'saiu', username: 'saiu', display_name: 'Saiu' })
    await resyncCall({ getState: jest.fn().mockResolvedValue(mine), meId: 'me', onEnded: jest.fn() })
    expect(useParticipantsStore.getState().people.map((p) => p.id)).toEqual(['u1', 'bot-music:ch1'])
    expect(useParticipantsStore.getState().voice.me).toMatchObject({ serverMuted: true })
  })

  it('na DM que ainda chama, a pessoa que não atendeu continua na tela', async () => {
    useCallSessionStore.getState().begin({ callId: 'c1', kind: 'dm', phase: 'outgoing', name: 'Ana' })
    useParticipantsStore.getState().upsert({ id: 'u1', username: 'ana', display_name: 'Ana' })
    await resyncCall({ getState: jest.fn().mockResolvedValue({ ...mine, participants: [{ user_id: 'me' }] }), meId: 'me', onEnded: jest.fn() })
    expect(useParticipantsStore.getState().people.map((p) => p.id)).toEqual(['u1'])
  })
})
