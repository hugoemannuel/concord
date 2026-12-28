import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { listMatches } from '../api/salinhas'
import { useServersStore } from '../../servers/store/serversStore'
import { duelo, vagas } from '../lib/fixtures.test-utils'
import { useSalinhasStore } from '../store/salinhasStore'
import { SalinhasScreen } from './SalinhasScreen'

jest.mock('../api/salinhas', () => ({ listMatches: jest.fn(), getMatch: jest.fn() }))
jest.mock('../hooks/useMatchActions', () => ({ useMatchActions: () => ({ busy: null }), joinMatchCall: jest.fn() }))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))

let mockPublished: (match: unknown) => void
jest.mock('./PublishSheet', () => ({
  PublishSheet: ({ onPublished }: { onPublished: (match: unknown) => void }) => {
    mockPublished = onPublished
    return null
  }
}))

const list = listMatches as jest.Mock

const setup = async () => {
  const onOpenMatch = jest.fn()
  await render(<SalinhasScreen onBack={jest.fn()} onOpenMatch={onOpenMatch} />)
  await act(async () => {})
  return onOpenMatch
}

describe('SalinhasScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    useSalinhasStore.setState({ lists: {}, byId: {}, missing: {} })
    useServersStore.setState({ servers: [] })
  })

  it('lista vazia e sem servidor: sem botão de publicar', async () => {
    list.mockResolvedValue([])
    await setup()
    expect(screen.getByText('Nenhuma vaga aberta agora. Que tal publicar a sua?')).toBeOnTheScreen()
    expect(screen.queryByText('Publicar partida')).toBeNull()
  })

  it('cartões da aba e trocar de aba busca de novo; tocar abre a partida', async () => {
    useServersStore.setState({ servers: [{ id: 'toca', name: 'Toca', owner_id: 'ana' }] })
    list.mockImplementation(async (tab: string) => (tab === 'duelo' ? [duelo(false, { id: 'm2', game: 'CS2' })] : [vagas()]))
    const onOpen = await setup()
    expect(screen.getByText('Publicar partida')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('tab', { name: 'Duelos' }))
    await act(async () => {})
    expect(list).toHaveBeenLastCalledWith('duelo')
    expect(screen.getByText('CS2')).toBeOnTheScreen()
    await fireEvent.press(screen.getByLabelText('Abrir a partida de CS2'))
    expect(onOpen).toHaveBeenCalledWith('m2')
  })

  it('falha ao carregar: diz o que houve e deixa tentar de novo', async () => {
    list.mockRejectedValueOnce(new Error('x')).mockResolvedValue([vagas({ game: 'CS2' })])
    await setup()
    expect(screen.getByText('Não deu para carregar as partidas.')).toBeOnTheScreen()
    await act(async () => fireEvent.press(screen.getByText('Tentar de novo')))
    expect(screen.queryByText('Não deu para carregar as partidas.')).toBeNull()
    expect(screen.getByText('CS2')).toBeOnTheScreen()
  })

  it('falha ao atualizar não some com a lista que já estava na tela', async () => {
    useSalinhasStore.setState({ lists: { vagas: [vagas({ game: 'CS2' })] } })
    list.mockRejectedValue(new Error('x'))
    await setup()
    expect(screen.getByText('Não deu para carregar as partidas.')).toBeOnTheScreen()
    expect(screen.getByText('CS2')).toBeOnTheScreen()
  })

  it('publicar um desafio pelo painel leva para a aba Duelos', async () => {
    useServersStore.setState({ servers: [{ id: 'toca', name: 'Toca', owner_id: 'ana' }] })
    list.mockResolvedValue([])
    await setup()
    await fireEvent.press(screen.getByText('Publicar partida'))
    await act(async () => mockPublished(duelo(false)))
    expect(screen.getByRole('tab', { name: 'Duelos' })).toBeSelected()
    expect(list).toHaveBeenLastCalledWith('duelo')
  })
})
