import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { Text } from 'react-native'
import { useLiveSoloStore } from '../store/liveSoloStore'
import { useScreenShareStore } from '../store/screenShareStore'
import { LiveStage } from './LiveStage'

const people = ['Ana', 'Bia', 'Caio'].map((name, i) => ({ id: `u${i + 1}`, username: name, display_name: name }))
const watch = (...ids: string[]) => act(async () => useScreenShareStore.setState({ sharers: ids, watching: ids, focused: ids.at(-1) ?? null }))

beforeEach(() => useScreenShareStore.getState().reset())

describe('LiveStage: várias transmissões', () => {
  it('uma grande e as outras embaixo; tocar numa troca a grande; lado a lado mostra todas', async () => {
    const onStop = jest.fn()
    await render(<LiveStage people={people} onStop={onStop} renderScreen={(id) => <Text>{`tela ${id}`}</Text>} />)
    expect(screen.queryByText(/Assistindo/)).toBeNull()
    await watch('u1', 'u2', 'u3')
    expect(screen.getByText('Assistindo a Caio')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Focar transmissão de Ana' }))
    expect(screen.getByText('Assistindo a Ana')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Parar de assistir' }))
    expect(onStop).toHaveBeenCalledWith('u1')

    await fireEvent.press(screen.getByRole('button', { name: 'Ver lado a lado' }))
    expect(screen.queryByText(/Assistindo/)).toBeNull()
    expect(screen.getAllByText(/^tela u/)).toHaveLength(3)
    await fireEvent.press(screen.getByRole('button', { name: 'Focar transmissão de Bia' }))
    expect(screen.getByText('Assistindo a Bia')).toBeOnTheScreen()
  })

  it('"Ouvir só esta live" só aparece com mais de uma aberta', async () => {
    await render(<LiveStage people={people} onStop={jest.fn()} renderScreen={() => null} />)
    await watch('u1')
    expect(screen.queryByRole('button', { name: 'Ouvir só esta live' })).toBeNull()
    await watch('u1', 'u2')
    await fireEvent.press(screen.getByRole('button', { name: 'Ouvir só esta live' }))
    expect(useLiveSoloStore.getState().soloId).toBe('u2')
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar a ouvir todas' }))
    expect(useLiveSoloStore.getState().soloId).toBeNull()
  })
})
