import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { useToastStore } from '../../../shared/store/toastStore'
import { useConversationsStore } from '../../chat/store/conversationsStore'
import { setDisappearing } from '../api/disappearing'
import { ChannelDisappearingMark } from './ChannelDisappearingMark'
import { DisappearingBanner } from './DisappearingBanner'
import { DisappearingButton } from './DisappearingButton'
import { DisappearingNotice } from './DisappearingNotice'
import { ExpiryMark } from './ExpiryMark'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../api/disappearing', () => ({ setDisappearing: jest.fn() }))

beforeEach(() => {
  jest.clearAllMocks()
  useToastStore.setState({ current: null })
  useConversationsStore.setState({ load: jest.fn().mockResolvedValue(undefined) })
})

describe('mensagens temporárias', () => {
  it('relógio da conversa: escolher o prazo salva e relê as conversas; ligado mostra o curto', async () => {
    jest.mocked(setDisappearing).mockResolvedValue(undefined)
    await render(<DisappearingButton conversationId="d1" current={null} />)
    await fireEvent.press(screen.getByRole('button', { name: 'Mensagens temporárias' }))
    expect(screen.getByRole('radio', { name: 'Desativadas' })).toBeChecked()
    await fireEvent.press(screen.getByRole('radio', { name: '7 dias' }))
    await waitFor(() => expect(setDisappearing).toHaveBeenCalledWith('d1', 604800))
    expect(useConversationsStore.getState().load).toHaveBeenCalled()
  })

  it('repetir o atual não salva; falha vira aviso', async () => {
    jest.mocked(setDisappearing).mockRejectedValue(new Error('Sem permissão'))
    await render(<DisappearingButton conversationId="d1" current={86400} />)
    expect(screen.getByText('24 h')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Mensagens temporárias' }))
    await fireEvent.press(screen.getByRole('radio', { name: '24 horas' }))
    expect(setDisappearing).not.toHaveBeenCalled()
    await fireEvent.press(screen.getByRole('button', { name: 'Mensagens temporárias' }))
    await fireEvent.press(screen.getByRole('radio', { name: 'Desativadas' }))
    await waitFor(() => expect(useToastStore.getState().current?.text).toBe('Sem permissão'))
  })

  it('faixa, selo do canal, aviso e relógio da mensagem', async () => {
    await render(
      <>
        <DisappearingBanner seconds={7776000} />
        <ChannelDisappearingMark seconds={604800} />
        <DisappearingNotice message={{ content: 'Ana ativou as mensagens temporárias: 24 horas' }} />
        <ExpiryMark expiresAt={new Date(Date.now() + 3 * 86_400_000 - 60_000).toISOString()} />
      </>
    )
    expect(screen.getByText('Mensagens temporárias ativadas: 90 dias')).toBeOnTheScreen()
    expect(screen.getByLabelText('Mensagens temporárias ativadas: 7 dias')).toBeOnTheScreen()
    expect(screen.getByText('Ana ativou as mensagens temporárias: 24 horas')).toBeOnTheScreen()
    expect(screen.getByLabelText('Some em 3 dias')).toBeOnTheScreen()
  })

  it('sem prazo, nada aparece', async () => {
    await render(
      <>
        <DisappearingBanner seconds={null} />
        <ChannelDisappearingMark seconds={null} />
        <ExpiryMark expiresAt={null} />
      </>
    )
    expect(screen.toJSON()).toBeNull()
  })
})
