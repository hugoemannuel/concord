import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { useToastStore } from '../../../shared/store/toastStore'
import type { ServerLevelProgress } from '../../serverlevel/lib/serverLevel'
import { useServerLevelStore } from '../../serverlevel/store/serverLevelStore'
import { RankingVisibilitySection } from './RankingVisibilitySection'

const mockFetch = jest.fn()
const mockSet = jest.fn()
jest.mock('../api/rankingVisibility', () => ({
  fetchRankingVisibility: (...a: unknown[]) => mockFetch(...a),
  setRankingVisibility: (...a: unknown[]) => mockSet(...a)
}))

jest.mock('../../serverlevel/api/serverLevel', () => ({ fetchServerLevel: jest.fn().mockResolvedValue({ level: 1, xp: 0 }) }))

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

  it('a prévia traz o XP e o nível, como no rank', async () => {
    useServerLevelStore.setState({ byServer: { s1: { level: 7, xp: 12345 } as ServerLevelProgress }, load: jest.fn() })
    await render(<RankingVisibilitySection server={server} />)
    expect(await screen.findByText('12.345 XP')).toBeOnTheScreen()
    expect(screen.getByText('Nv. 7')).toBeOnTheScreen()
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
