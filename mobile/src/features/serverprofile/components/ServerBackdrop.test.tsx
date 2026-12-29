import { act, fireEvent, render, renderHook, screen } from '@testing-library/react-native'
import type { ServerProfile, ServerTheme } from '../api/serverProfile'
import { useServerInk } from '../hooks/useServerLook'
import { useServerProfileStore } from '../store/serverProfileStore'
import { useServerThemePrefStore } from '../store/serverThemePrefStore'
import { ServerBackdrop } from './ServerBackdrop'

const image = '/api/server-profile-images/01234567-89ab-cdef-0123-456789abcdef'
const show = async (theme: Partial<ServerTheme>): Promise<void> => {
  useServerProfileStore.setState({ byServer: { s1: { theme: { starter: '', image: '', dim: 50, ...theme } } as ServerProfile }, load: jest.fn() })
  await render(<ServerBackdrop serverId="s1" />)
}

beforeEach(() => useServerThemePrefStore.setState({ enabled: true }))

describe('ServerBackdrop', () => {
  it('a imagem se apoia onde o servidor escolheu', async () => {
    await show({ image, custom: { position: 'left', blur: 6 } })
    await fireEvent(screen.getByTestId('server-backdrop', { includeHiddenElements: true }), 'layout', { nativeEvent: { layout: { width: 100, height: 200 } } })
    const art = () => screen.getByTestId('server-backdrop-image', { includeHiddenElements: true })
    expect(art().props.blurRadius).toBe(6)
    await fireEvent(art(), 'load', { nativeEvent: { source: { width: 400, height: 200 } } })
    expect(art()).toHaveStyle({ width: 400, height: 200, left: 0, top: 0 })
  })

  it('a borda na cor do servidor; quem desligou os fundos não vê nada', async () => {
    await show({ custom: { border: '#ff8800' } })
    expect(screen.getByTestId('server-border')).toHaveStyle({ borderColor: '#ff8800' })
    await act(async () => useServerThemePrefStore.setState({ enabled: false }))
    expect(screen.queryByTestId('server-border')).toBeNull()
  })
})

describe('useServerInk', () => {
  it('a cor do texto do servidor, a mesma para todos os canais; sem escolha, nada', async () => {
    useServerProfileStore.setState({ byServer: { s1: { theme: { starter: '', image: '', dim: 50, custom: { text: '#ffd0a0' } } } as ServerProfile } })
    const { result, rerender } = await renderHook(({ id }: { id: string }) => useServerInk(id), { initialProps: { id: 's1' } })
    const first = result.current
    expect(first).toEqual({ color: '#ffd0a0' })
    await rerender({ id: 's1' })
    expect(result.current).toBe(first)
    await rerender({ id: 's2' })
    expect(result.current).toBeUndefined()
  })
})
