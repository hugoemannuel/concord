import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { ApiError } from '../../../../shared/api/client'
import * as api from '../../api/review'
import { testHosted } from '../../lib/pluginFixture'
import { usePluginReviewStore } from '../../store/pluginReviewStore'
import { PluginCodeView } from './PluginCodeView'
import { PluginReview } from './PluginReview'

const mockPush = jest.fn()
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../../../auth/lib/secureTokens')
jest.mock('../../../../shared/store/toastStore', () => ({ showToast: jest.fn() }))
jest.mock('../../api/review')

const waiting = testHosted({ status: 'pending', version: 4, review_version: 3, permissions: ['internet'] })
const report: api.PluginReport = { id: 'r1', plugin_id: 'a', plugin_name: 'Placar', version: 2, reason: 'golpe', details: '', reporter_username: 'ana', created_at: '' }

beforeEach(() => {
  jest.clearAllMocks()
  usePluginReviewStore.setState(usePluginReviewStore.getInitialState(), true)
  jest.mocked(api.fetchReviewQueue).mockResolvedValue({ pending: [waiting], reports: [report] })
  jest.mocked(api.searchPlugins).mockResolvedValue([])
})

describe('PluginReview', () => {
  it('mostra o que pede e abre o código da versão que espera decisão', async () => {
    await render(<PluginReview />)
    expect(await screen.findByText('Acessar a internet')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Ver o código' }))
    expect(mockPush).toHaveBeenCalledWith('/time/codigo/a?versao=3')
  })

  it('aprovar leva a versão aberta; se o autor mandou outra, a folha avisa', async () => {
    jest.mocked(api.reviewPlugin).mockRejectedValue(new ApiError(409, 'x', 'version_changed'))
    await render(<PluginReview />)
    await fireEvent.press(await screen.findByRole('button', { name: 'Aprovar' }))
    expect(api.reviewPlugin).not.toHaveBeenCalled()
    await fireEvent.press(screen.getAllByRole('button', { name: 'Aprovar' })[1])
    expect(api.reviewPlugin).toHaveBeenCalledWith('a', { status: 'approved', version: 3, note: undefined })
    expect(await screen.findByText('O autor mandou outra versão. Abra a nova antes de decidir.')).toBeOnTheScreen()
  })

  it('da denúncia, procura o plugin em todos', async () => {
    await render(<PluginReview />)
    await fireEvent.press(await screen.findByRole('tab', { name: 'Denúncias (1)' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Procurar o plugin' }))
    expect(screen.getByLabelText('Nome do plugin ou @ do autor')).toHaveDisplayValue('Placar')
    await waitFor(() => expect(api.searchPlugins).toHaveBeenCalledWith('Placar'))
    expect(await screen.findByText('Nenhum plugin encontrado.')).toBeOnTheScreen()
  })

  it('a fila não carregou: diz e deixa tentar de novo', async () => {
    jest.mocked(api.fetchReviewQueue).mockRejectedValueOnce(new Error('rede'))
    await render(<PluginReview />)
    await fireEvent.press(await screen.findByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByText('Placar')).toBeOnTheScreen()
  })
})

describe('PluginCodeView', () => {
  it('mostra o que a versão pede e o código', async () => {
    jest.mocked(api.fetchPluginCode).mockResolvedValue({ name: 'Placar', description: 'Placar do jogo', permissions: [], html: '<p>oi</p>' })
    await render(<PluginCodeView id="a" version={3} />)
    expect(await screen.findByText('<p>oi</p>')).toBeOnTheScreen()
    expect(api.fetchPluginCode).toHaveBeenCalledWith('a', 3)
    expect(screen.getByText('Não pede permissão nenhuma.')).toBeOnTheScreen()
  })
})
