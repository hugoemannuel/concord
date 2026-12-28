import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { ScrollView, Text } from 'react-native'
import { usePullToRefresh } from '../hooks/usePullToRefresh'
import { useToastStore } from '../store/toastStore'
import { LoadState } from './LoadState'

const props = { loadingLabel: 'Carregando convites', errorText: 'Não foi possível carregar os convites.', onRetry: jest.fn() }

describe('LoadState', () => {
  it('carregando, erro com "Tentar de novo", vazio e pronto', async () => {
    const { rerender } = await render(<LoadState {...props} status="loading" />)
    expect(screen.getByLabelText('Carregando convites')).toBeOnTheScreen()
    await rerender(<LoadState {...props} status="error" />)
    expect(screen.getByText('Não foi possível carregar os convites.')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(props.onRetry).toHaveBeenCalledTimes(1)
    const onPress = jest.fn()
    await rerender(<LoadState {...props} status="ready" empty={{ text: 'Nenhum convite ainda.', action: { label: 'Criar convite', onPress } }} />)
    await fireEvent.press(screen.getByRole('button', { name: 'Criar convite' }))
    expect(onPress).toHaveBeenCalledTimes(1)
    await rerender(
      <LoadState {...props} status="ready" empty={null}>
        <Text>a lista</Text>
      </LoadState>
    )
    expect(screen.getByText('a lista')).toBeOnTheScreen()
  })
})

describe('usePullToRefresh', () => {
  const control = () => screen.getByTestId('lista').props.refreshControl.props

  it('gira até terminar; falhou, avisa e para de girar', async () => {
    let settle = { ok: (): void => {}, fail: (): void => {} }
    const reload = jest.fn(() => new Promise<void>((ok, fail) => (settle = { ok, fail: () => fail(new Error('fora')) })))
    function List() {
      return <ScrollView testID="lista" refreshControl={usePullToRefresh(reload)} />
    }
    await render(<List />)
    await act(async () => control().onRefresh())
    expect(control().refreshing).toBe(true)
    await act(async () => settle.ok())
    expect(control().refreshing).toBe(false)
    expect(useToastStore.getState().current).toBeNull()
    await act(async () => control().onRefresh())
    await act(async () => settle.fail())
    expect(control().refreshing).toBe(false)
    expect(useToastStore.getState().current).toMatchObject({ text: 'Não foi possível atualizar. Tente de novo.', tone: 'error' })
  })
})
