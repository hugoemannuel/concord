import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { Text } from 'react-native'
import { useServersStore } from '../../servers/store/serversStore'
import { confirmAgeGate, getAgeGate } from '../api/ageGate'
import { useAgeGateStore } from '../store/ageGateStore'
import { ChannelAgeGate } from './ChannelAgeGate'

jest.mock('../api/ageGate', () => ({ getAgeGate: jest.fn(), confirmAgeGate: jest.fn(), undoAgeGate: jest.fn() }))

const channel = (id: string, age_restricted: boolean) => ({ id, server_id: 's1', name: id, type: 'text' as const, age_restricted, created_by: '', created_at: '', updated_at: '' })
const onBack = jest.fn()
const open = (channelId: string) =>
  render(
    <ChannelAgeGate channelId={channelId} serverId="s1" onBack={onBack}>
      <Text>conversa</Text>
    </ChannelAgeGate>
  )

beforeEach(() => {
  jest.clearAllMocks()
  useAgeGateStore.getState().reset()
  useServersStore.setState({ channelsByServer: { s1: [channel('geral', false), channel('noite', true)] } })
})

describe('ChannelAgeGate', () => {
  it('canal comum abre direto, sem consultar nada', async () => {
    await open('geral')
    expect(screen.getByText('conversa')).toBeOnTheScreen()
    expect(getAgeGate).not.toHaveBeenCalled()
  })

  it('canal 18+: o chat só monta depois de confirmar', async () => {
    jest.mocked(getAgeGate).mockResolvedValue({ status: 'none' })
    jest.mocked(confirmAgeGate).mockResolvedValue({ status: 'confirmed' })
    await open('noite')
    const confirm = await screen.findByRole('button', { name: 'Tenho 18 anos ou mais' })
    expect(screen.queryByText('conversa')).toBeNull()
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }))
    expect(onBack).toHaveBeenCalled()
    await fireEvent.press(confirm)
    await waitFor(() => expect(screen.getByText('conversa')).toBeOnTheScreen())
  })

  it('aberto sem os canais do servidor: busca antes de decidir', async () => {
    const loadChannels = jest.fn(async () => useServersStore.setState({ channelsByServer: { s1: [channel('noite', true)] } }))
    useServersStore.setState({ channelsByServer: {}, loadChannels })
    jest.mocked(getAgeGate).mockResolvedValue({ status: 'none' })
    await open('noite')
    expect(loadChannels).toHaveBeenCalledWith('s1')
    expect(await screen.findByRole('button', { name: 'Tenho 18 anos ou mais' })).toBeOnTheScreen()
  })

  it('menor de idade: diz o motivo e só deixa voltar', async () => {
    jest.mocked(getAgeGate).mockResolvedValue({ status: 'underage' })
    await open('noite')
    expect(await screen.findByText(/menos de 18 anos/)).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Tenho 18 anos ou mais' })).toBeNull()
  })

  it('a recusa do servidor avisa e troca o motivo', async () => {
    jest.mocked(getAgeGate).mockResolvedValueOnce({ status: 'none' }).mockResolvedValue({ status: 'waiting' })
    jest.mocked(confirmAgeGate).mockRejectedValue(new Error('data trocada'))
    await open('noite')
    await fireEvent.press(await screen.findByRole('button', { name: 'Tenho 18 anos ou mais' }))
    expect(await screen.findByText(/mudou sua data de nascimento/)).toBeOnTheScreen()
  })
})
