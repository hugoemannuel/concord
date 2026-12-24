import { fireEvent, render, screen } from '@testing-library/react-native'
import { GifsTab } from './GifsTab'

const gif = (id: string) => ({ id, title: `gif ${id}`, url: 'https://x/y.gif', preview_url: '', width: 1, height: 1 })
const props = { gifs: [gif('a')], loading: false, favorites: [gif('b')], searching: false, onSelect: jest.fn(), onToggleFavorite: jest.fn() }

beforeEach(() => jest.clearAllMocks())

describe('GifsTab', () => {
  it('sem busca: os favoritos primeiro, depois os em alta; tocar envia e a estrela favorita', async () => {
    await render(<GifsTab {...props} />)
    expect(screen.getByText('Favoritos')).toBeOnTheScreen()
    expect(screen.getByText('Em alta')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'gif a' }))
    expect(props.onSelect).toHaveBeenCalledWith(props.gifs[0])
    await fireEvent.press(screen.getByRole('button', { name: 'Favoritar GIF' }))
    expect(props.onToggleFavorite).toHaveBeenCalledWith(props.gifs[0])
    expect(screen.getByRole('button', { name: 'Tirar dos favoritos' })).toBeSelected()
  })

  it('buscando: só o resultado', async () => {
    await render(<GifsTab {...props} searching />)
    expect(screen.queryByText('Favoritos')).toBeNull()
  })

  it('KLIPY fora do ar: os favoritos continuam', async () => {
    await render(<GifsTab {...props} gifs={[]} unavailable />)
    expect(screen.getByRole('button', { name: 'gif b' })).toBeOnTheScreen()
    expect(screen.getByText('GIFs indisponíveis.')).toBeOnTheScreen()
  })
})
