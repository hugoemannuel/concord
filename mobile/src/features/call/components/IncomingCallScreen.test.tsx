import { fireEvent, render, screen } from '@testing-library/react-native'
import { useIncomingCallStore } from '../store/incomingCallStore'
import { IncomingCallScreen } from './IncomingCallScreen'

beforeEach(() => useIncomingCallStore.getState().clear())

describe('IncomingCallScreen', () => {
  it('sem chamada tocando não mostra nada', async () => {
    await render(<IncomingCallScreen onAccept={jest.fn()} onDecline={jest.fn()} />)
    expect(screen.queryByText('Atender')).toBeNull()
  })

  it('mostra quem liga e chama atender ou recusar', async () => {
    useIncomingCallStore.getState().ring({ callId: 'c1', conversationId: 'cv', initiator: { id: 'u1', username: 'ana', display_name: 'Ana' } })
    const onAccept = jest.fn()
    const onDecline = jest.fn()
    await render(<IncomingCallScreen onAccept={onAccept} onDecline={onDecline} />)
    expect(screen.getByText('Ana')).toBeOnTheScreen()
    expect(screen.getByText('Está te ligando')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Atender' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Recusar' }))
    expect(onAccept).toHaveBeenCalled()
    expect(onDecline).toHaveBeenCalled()
  })

  it('a foto em GIF de quem liga anima', async () => {
    useIncomingCallStore.getState().ring({ callId: 'c1', conversationId: 'cv', initiator: { id: 'u1', username: 'ana', display_name: 'Ana', avatar_url: '/avatars/a_ana.gif' } })
    await render(<IncomingCallScreen onAccept={jest.fn()} onDecline={jest.fn()} />)
    expect(screen.getByLabelText('Foto de Ana').props.source.uri).toMatch(/a_ana\.gif$/)
  })
})

describe('IncomingCallScreen: moldura (#482)', () => {
  it('a moldura de quem liga aparece e anima', async () => {
    useIncomingCallStore.getState().ring({ callId: 'c1', conversationId: 'cv', initiator: { id: 'u1', username: 'ana', display_name: 'Ana', avatar_decoration_url: '/api/profile-media/a_d' } })
    await render(<IncomingCallScreen onAccept={jest.fn()} onDecline={jest.fn()} />)
    expect(screen.getByTestId('avatar-decoration', { includeHiddenElements: true }).props.source).toEqual({ uri: 'http://localhost:8080/api/profile-media/a_d' })
  })
})

it('grupo: o nome dele e quem está ligando', async () => {
  useIncomingCallStore.getState().ring({ callId: 'c1', conversationId: 'g1', initiator: { id: 'u1', username: 'ana', display_name: 'Ana' }, group: { name: 'Turma', iconUrl: null } })
  await render(<IncomingCallScreen onAccept={jest.fn()} onDecline={jest.fn()} />)
  expect(screen.getByText('Turma')).toBeOnTheScreen()
  expect(screen.getByText('Ana está ligando para o grupo')).toBeOnTheScreen()
})
