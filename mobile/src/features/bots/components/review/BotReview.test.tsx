import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { ApiError } from '../../../../shared/api/client'
import { showToast } from '../../../../shared/store/toastStore'
import { listPendingBots, reviewListing } from '../../api/botReview'
import { listDirectory } from '../../api/bots'
import { fullBot, publicBot } from '../../lib/botFixture'
import { BotReview } from './BotReview'

jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn() }) }))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../../../../shared/store/toastStore', () => ({ showToast: jest.fn() }))
jest.mock('../../api/botReview')
jest.mock('../../api/bots')

const button = (name: string) => screen.getByRole('button', { name })

beforeEach(() => {
  jest.clearAllMocks()
  jest.mocked(listPendingBots).mockResolvedValue([fullBot({ id: 'b1', name: 'Placar', username: 'placar', reads_messages: true })])
  jest.mocked(listDirectory).mockResolvedValue([])
})

describe('BotReview', () => {
  it('aponta o que olhar; aprovar só vai depois de confirmar com o nome, e a fila recarrega', async () => {
    jest.mocked(reviewListing).mockResolvedValue(fullBot())
    await render(<BotReview />)
    expect(await screen.findByText('Lê todas as mensagens')).toBeOnTheScreen()
    await fireEvent.press(button('Aprovar'))
    expect(screen.getByText('Placar (@placar)')).toBeOnTheScreen()
    expect(reviewListing).not.toHaveBeenCalled()
    await fireEvent.press(screen.getAllByRole('button', { name: 'Aprovar' })[1])
    expect(reviewListing).toHaveBeenCalledWith('b1', 'approved', '')
    await waitFor(() => expect(listPendingBots).toHaveBeenCalledTimes(2))
    expect(showToast).toHaveBeenCalledWith('Bot aprovado.')
  })

  it('recusar exige o motivo; se já mudou, a folha explica e guarda o texto', async () => {
    jest.mocked(reviewListing).mockRejectedValue(new ApiError(409, 'x', 'invalid_transition'))
    await render(<BotReview />)
    await fireEvent.press(await screen.findByRole('button', { name: 'Recusar' }))
    const send = () => screen.getAllByRole('button', { name: 'Recusar' })[1]
    expect(send()).toBeDisabled()
    await fireEvent.changeText(screen.getByLabelText('Motivo'), ' Falta a descrição ')
    await fireEvent.press(send())
    expect(reviewListing).toHaveBeenCalledWith('b1', 'rejected', 'Falta a descrição')
    expect(await screen.findByText('O estado do bot na vitrine já mudou. Recarregue e veja de novo.')).toBeOnTheScreen()
    expect(screen.getByLabelText('Motivo')).toHaveDisplayValue(' Falta a descrição ')
  })

  it('na vitrine, só dá para tirar', async () => {
    jest.mocked(listDirectory).mockResolvedValue([publicBot({ id: 'b2' })])
    await render(<BotReview />)
    await fireEvent.press(screen.getByRole('tab', { name: 'Na vitrine' }))
    expect(await screen.findByRole('button', { name: 'Tirar da vitrine' })).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Aprovar' })).toBeNull()
  })
})
