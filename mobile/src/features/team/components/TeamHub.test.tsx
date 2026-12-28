import { fireEvent, render, screen } from '@testing-library/react-native'
import { listPendingBots } from '../../bots/api/botReview'
import { fullBot } from '../../bots/lib/botFixture'
import { fetchReviewQueue } from '../../plugins/api/review'
import { fetchSalinhaSummary } from '../../reports/api/reports'
import { TeamHub } from './TeamHub'

const mockPush = jest.fn()
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
  useFocusEffect: (run: () => void) => jest.requireActual('react').useEffect(run, [run])
}))
jest.mock('../../auth/lib/secureTokens')
jest.mock('../../bots/api/botReview')
jest.mock('../../plugins/api/review')
jest.mock('../../reports/api/reports')

describe('TeamHub', () => {
  it('conta o que espera em cada fila; a que falhou só fica sem número', async () => {
    jest.mocked(listPendingBots).mockResolvedValue([fullBot(), fullBot({ id: 'b2' })])
    jest.mocked(fetchReviewQueue).mockRejectedValue(new Error('rede'))
    jest.mocked(fetchSalinhaSummary).mockResolvedValue({ can_manage: true, open_count: 3 })
    await render(<TeamHub />)
    expect(await screen.findByText('2 esperando')).toBeOnTheScreen()
    expect(screen.getByText('3 em aberto')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Denúncias' }))
    expect(mockPush).toHaveBeenCalledWith('/time/denuncias')
  })
})
