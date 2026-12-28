import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { useNetworkStore } from '../store/networkStore'
import { Avatar } from './Avatar'

describe('Avatar', () => {
  it('sem foto: mostra a inicial do nome', async () => {
    await render(<Avatar name="ana mobile" size={40} />)
    expect(screen.getByText('A')).toBeOnTheScreen()
  })

  it('com foto: mostra a imagem com o endereço resolvido', async () => {
    await render(<Avatar name="Ana" uri="/api/media/a.png" size={40} />)
    const image = screen.getByLabelText('Foto de Ana')
    expect(image.props.source).toEqual({ uri: 'http://localhost:8080/api/media/a.png' })
  })

  // Regressão: uma falha de rede prendia o avatar na inicial até reabrir o app.
  it('a foto falhou: mostra a inicial, e pede de novo quando a conexão volta ou a foto muda', async () => {
    const { rerender } = await render(<Avatar name="Ana" uri="/api/media/a.png" size={40} />)
    await fireEvent(screen.getByLabelText('Foto de Ana'), 'error')
    expect(screen.getByText('A')).toBeOnTheScreen()
    await act(async () => useNetworkStore.setState({ online: false }))
    expect(screen.getByText('A')).toBeOnTheScreen()
    await act(async () => useNetworkStore.setState({ online: true }))
    expect(screen.getByLabelText('Foto de Ana')).toBeOnTheScreen()
    await fireEvent(screen.getByLabelText('Foto de Ana'), 'error')
    await rerender(<Avatar name="Ana" uri="/api/media/b.png" size={40} />)
    expect(screen.getByLabelText('Foto de Ana').props.source).toEqual({ uri: 'http://localhost:8080/api/media/b.png' })
  })

  it('GIF animado fica parado por padrão (listas) e anima com animated', async () => {
    await render(<Avatar name="Ana" uri="/api/profile-media/a_1" size={40} />)
    expect(screen.getByLabelText('Foto de Ana').props.source).toEqual({ uri: 'http://localhost:8080/api/profile-media/a_1/static' })
    await render(<Avatar name="Bia" uri="/api/profile-media/a_2" size={40} animated />)
    expect(screen.getByLabelText('Foto de Bia').props.source).toEqual({ uri: 'http://localhost:8080/api/profile-media/a_2' })
  })

  it('moldura (#482): 1,25x o avatar, centralizada por cima, parada nas listas', async () => {
    await render(<Avatar name="Ana" uri="/api/media/a.png" size={40} decorationUrl="/api/profile-media/a_d" />)
    const frame = screen.getByTestId('avatar-decoration', { includeHiddenElements: true })
    expect(frame.props.source).toEqual({ uri: 'http://localhost:8080/api/profile-media/a_d/static' })
    expect(frame).toHaveStyle({ position: 'absolute', width: 50, height: 50, left: -5, top: -5 })
  })

  it('moldura anima onde o avatar anima (cartão, barra de baixo, chamada recebida)', async () => {
    await render(<Avatar name="Ana" size={36} decorationUrl="/api/profile-media/a_d" animated />)
    expect(screen.getByTestId('avatar-decoration', { includeHiddenElements: true }).props.source).toEqual({ uri: 'http://localhost:8080/api/profile-media/a_d' })
  })

  it('sem moldura não desenha nada por cima', async () => {
    await render(<Avatar name="Ana" size={40} decorationUrl={null} />)
    expect(screen.queryByTestId('avatar-decoration', { includeHiddenElements: true })).toBeNull()
  })

  it('nome vazio não quebra', async () => {
    await render(<Avatar name="" size={40} />)
    expect(screen.getByText('?')).toBeOnTheScreen()
  })
})
