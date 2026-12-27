import { render, screen } from '@testing-library/react-native'
import { Text } from 'react-native'
import { useActivityStore } from '../store/activityStore'
import { ActivityLine } from './ActivityLine'

beforeEach(() => useActivityStore.setState({ byUser: {} }))

describe('ActivityLine', () => {
  it('jogando: o nome do jogo', async () => {
    useActivityStore.setState({ byUser: { u1: { game: { name: 'Valorant', started_at: 1 } } } })
    await render(<ActivityLine userId="u1" />)
    expect(screen.getByText('Valorant')).toBeOnTheScreen()
    expect(screen.getByLabelText('Jogando Valorant')).toBeOnTheScreen()
  })

  it('ouvindo: "Ouvindo <música>"', async () => {
    useActivityStore.setState({ byUser: { u1: { listening: { app: 'Spotify', title: 'Música boa', started_at: 1 } } } })
    await render(<ActivityLine userId="u1" />)
    expect(screen.getByText('Ouvindo Música boa')).toBeOnTheScreen()
  })

  it('usando app desktop: o nome do app e leitura acessível', async () => {
    useActivityStore.setState({ byUser: { u1: { game: { name: 'Visual Studio Code', kind: 'app', started_at: 1 } } } })
    await render(<ActivityLine userId="u1" />)
    expect(screen.getByText('Visual Studio Code')).toBeOnTheScreen()
    expect(screen.getByLabelText('Usando Visual Studio Code')).toBeOnTheScreen()
  })

  it('sem atividade: mostra o que veio no lugar (ou nada)', async () => {
    await render(<ActivityLine userId="u1" fallback={<Text>@ana</Text>} />)
    expect(screen.getByText('@ana')).toBeOnTheScreen()
  })
})
