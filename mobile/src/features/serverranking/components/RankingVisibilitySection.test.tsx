import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { useToastStore } from '../../../shared/store/toastStore'
import { RankingVisibilitySection } from './RankingVisibilitySection'

const mockFetch = jest.fn()
const mockSet = jest.fn()
jest.mock('../api/rankingVisibility', () => ({
  fetchRankingVisibility: (...a: unknown[]) => mockFetch(...a),
  setRankingVisibility: (...a: unknown[]) => mockSet(...a)
}))

const server = { id: 's1', name: 'Salinha', icon_url: null }

beforeEach(() => {
  jest.clearAllMocks()
  mockFetch.mockResolvedValue({ show: true })
})

describe('RankingVisibilitySection (app)', () => {
  it('carrega ligado, com o texto da opção e a prévia com o nome', async () => {
    await render(<RankingVisibilitySection server={server} />)
    expect(mockFetch).toHaveBeenCalledWith('s1')
    expect(await screen.findByLabelText('Mostrar nome e ícone no rank global')).toHaveProp('value', true)
    expect(screen.getByText(/Os membros continuam vendo normal\./)).toBeOnTheScreen()
    expect(screen.getByText('Salinha')).toBeOnTheScreen()
  })

  it('desligar grava e a prévia vira "Servidor oculto"', async () => {
    mockSet.mockResolvedValue({ show: false })
    await render(<RankingVisibilitySection server={server} />)
    const sw = await screen.findByLabelText('Mostrar nome e ícone no rank global')
    await act(async () => fireEvent(sw, 'valueChange', false))
    expect(mockSet).toHaveBeenCalledWith('s1', false)
    expect(screen.getByText('Servidor oculto')).toBeOnTheScreen()
  })

  it('erro ao gravar volta o interruptor e avisa', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {})
    mockSet.mockRejectedValue(new Error('403'))
    await render(<RankingVisibilitySection server={server} />)
    const sw = await screen.findByLabelText('Mostrar nome e ícone no rank global')
    await act(async () => fireEvent(sw, 'valueChange', false))
    expect(screen.getByLabelText('Mostrar nome e ícone no rank global')).toHaveProp('value', true)
    expect(useToastStore.getState().current?.text).toBe('Não foi possível salvar. Tente de novo.')
  })
})
