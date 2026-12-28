import { fireEvent, render, screen } from '@testing-library/react-native'
import { Text } from 'react-native'
import { ApiError } from '../../../shared/api/client'
import { useAvisosStore } from '../../announcements/store/avisosStore'
import { TeamPage } from './TeamPage'

const mockAccess = jest.fn()
jest.mock('../../admin/api/admin', () => ({ fetchAccess: () => mockAccess() }))
const mockRouter = { canGoBack: () => false, back: jest.fn(), replace: jest.fn() }
jest.mock('expo-router', () => ({ useRouter: () => mockRouter }))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))

const page = () =>
  render(
    <TeamPage title="Denúncias">
      <Text>fila</Text>
    </TeamPage>
  )

beforeEach(() => {
  jest.clearAllMocks()
  useAvisosStore.setState({ canManage: false })
})

describe('TeamPage', () => {
  it('quem já se sabe que é do time entra direto', async () => {
    useAvisosStore.setState({ canManage: true })
    await page()
    expect(screen.getByText('fila')).toBeOnTheScreen()
    expect(mockAccess).not.toHaveBeenCalled()
  })

  it('quem não é do time não vê a tela nem o nome dela, e o voltar leva ao início', async () => {
    mockAccess.mockRejectedValue(new ApiError(404, 'not found'))
    await page()
    expect(await screen.findByText('Página não encontrada.')).toBeOnTheScreen()
    expect(screen.queryByText('Denúncias')).toBeNull()
    expect(screen.queryByText('fila')).toBeNull()
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }))
    expect(mockRouter.replace).toHaveBeenCalledWith('/')
  })

  it('sem rede não é recusa: deixa tentar de novo', async () => {
    mockAccess.mockRejectedValueOnce(new ApiError(0, 'rede')).mockResolvedValueOnce({ ok: true })
    await page()
    await fireEvent.press(await screen.findByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByText('fila')).toBeOnTheScreen()
  })
})
