import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { ApiError } from '../../../shared/api/client'
import { deleteRiotAccount, fetchRiotAccount, saveRiotAccount } from '../api/riot'
import { GameAccountsSection } from './GameAccountsSection'

jest.mock('expo-secure-store')
jest.mock('react-native-safe-area-context', () => ({ ...jest.requireActual('react-native-safe-area-context'), useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../api/riot', () => ({ fetchRiotAccount: jest.fn(), saveRiotAccount: jest.fn(), deleteRiotAccount: jest.fn() }))

const view = { enabled: true, linked: false, riot_id: '', platform: 'br1', platforms: ['br1', 'na1'] }

describe('GameAccountsSection', () => {
  beforeEach(() => jest.clearAllMocks())

  it('vincula com a região escolhida', async () => {
    jest.mocked(fetchRiotAccount).mockResolvedValue(view)
    jest.mocked(saveRiotAccount).mockResolvedValue({ ...view, linked: true, riot_id: 'Mugis#BR1', platform: 'na1' })
    jest.mocked(deleteRiotAccount).mockResolvedValue(view)
    await render(<GameAccountsSection />)
    await fireEvent.changeText(await screen.findByLabelText('Riot ID (nome#tag)'), 'Mugis#BR1')
    await fireEvent.press(screen.getByRole('button', { name: 'Região: Brasil (BR)' }))
    await fireEvent.press(screen.getByRole('menuitem', { name: 'América do Norte (NA)' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }))
    expect(saveRiotAccount).toHaveBeenCalledWith('Mugis#BR1', 'na1')
    expect(await screen.findByText('Mugis#BR1')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Desvincular' }))
    expect(deleteRiotAccount).toHaveBeenCalled()
  })

  it('erro da Riot vira texto', async () => {
    jest.mocked(fetchRiotAccount).mockResolvedValue(view)
    jest.mocked(saveRiotAccount).mockRejectedValue(new ApiError(404, 'x', 'riot_not_found'))
    await render(<GameAccountsSection />)
    await fireEvent.press(await screen.findByRole('button', { name: 'Salvar' }))
    await waitFor(() => expect(screen.getByText('Não achamos esse Riot ID nessa região.')).toBeOnTheScreen())
  })
})
