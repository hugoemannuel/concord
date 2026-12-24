import { act, render, screen, waitFor } from '@testing-library/react-native'
import { injected } from '../../../../tests/mocks/webview'
import { useIncomingCallStore } from '../../call/store/incomingCallStore'
import { fetchRetroWindow } from '../api/retrospectiva'
import { MUITO } from '../lib/fakeStories'
import { runImageAction } from '../lib/retroImage'
import { useRetrospectivaStore } from '../store/retrospectivaStore'
import { RetrospectivaHost } from './RetrospectivaHost'

jest.mock('../api/retrospectiva', () => ({ fetchRetro: jest.fn(), fetchRetroWindow: jest.fn() }))
jest.mock('../lib/retroHtml.generated', () => ({ RETRO_HTML: '<html><head></head></html>' }))
jest.mock('../lib/retroBadges.generated', () => ({ RETRO_BADGES: { 'coruja-3': 'QQ' } }))
jest.mock('../lib/retroImage', () => ({ runImageAction: jest.fn() }))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 24, bottom: 0, left: 0, right: 0 }) }))

beforeEach(() => {
  jest.clearAllMocks()
  jest.mocked(fetchRetroWindow).mockResolvedValue({ open: true, year: 2026, preview: false })
  useIncomingCallStore.setState({ call: null })
})

const send = (message: object) => act(async () => screen.getByTestId('webview').props.onMessage({ nativeEvent: { data: JSON.stringify(message) } }))

async function open() {
  await render(<RetrospectivaHost />)
  await act(async () => useRetrospectivaStore.setState({ story: MUITO, year: 2026 }))
  await waitFor(() => expect(screen.getByTestId('webview')).toBeTruthy())
}

describe('RetrospectivaHost', () => {
  it('pergunta se está aberta e mostra a história com os dados dela; o X da página fecha', async () => {
    await open()
    expect(useRetrospectivaStore.getState().available).toBe(true)
    const { html } = screen.getByTestId('webview').props.source
    expect(html).toContain('Marina Duarte')
    expect(html).toContain('data:image/webp;base64,QQ')
    await send({ type: 'close' })
    expect(screen.queryByTestId('retrospectiva')).toBeNull()
  })

  it('compartilhar passa a imagem para o app', async () => {
    jest.mocked(runImageAction).mockResolvedValue(true)
    await open()
    await send({ type: 'share', id: 1, png: 'AAA' })
    expect(runImageAction).toHaveBeenCalledWith('share', 'AAA', 2026)
    expect(injected.at(-1)).toContain('__retroReply(1,true)')
  })

  it('falhou: a página avisa; desistiu de escolher a pasta: ninguém diz nada', async () => {
    jest.mocked(runImageAction).mockRejectedValueOnce(new Error('sem espaço')).mockResolvedValueOnce(false)
    await open()
    await send({ type: 'save', id: 2, png: 'AAA' })
    expect(injected.at(-1)).toContain('__retroReply(2,false)')
    const before = injected.length
    await send({ type: 'save', id: 3, png: 'AAA' })
    expect(injected).toHaveLength(before)
  })

  it('tocou uma chamada: a história sai da frente', async () => {
    await open()
    await act(async () => useIncomingCallStore.setState({ call: { id: 'x' } as never }))
    expect(screen.queryByTestId('retrospectiva')).toBeNull()
  })
})
