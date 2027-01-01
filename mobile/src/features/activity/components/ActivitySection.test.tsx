import { render, screen } from '@testing-library/react-native'
import { useAuthStore } from '../../auth/store/authStore'
import { useActivityStore } from '../store/activityStore'
import { ActivitySection } from './ActivitySection'

jest.mock('../../auth/lib/secureTokens')
jest.mock('../api/activities', () => ({ fetchActivities: jest.fn() }))
import { fetchActivities } from '../api/activities'

const user = { id: 'u1', username: 'ana', display_name: 'Ana', email: 'a@b.co' }

beforeEach(() => {
  useAuthStore.setState({ user })
  useActivityStore.setState({ byUser: {} })
})

describe('Configurações → Atividade no celular', () => {
  it('mostra o que os outros veem agora e diz onde se escolhe', async () => {
    jest.mocked(fetchActivities).mockResolvedValue({ u1: { name: 'Celeste', kind: 'game', started_at: Date.now() } })
    await render(<ActivitySection />)
    expect(await screen.findByText('Celeste')).toBeOnTheScreen()
    expect(screen.queryByText(/Nada aparece agora/)).toBeNull()
    expect(screen.getByText(/na Salinha do computador/)).toBeOnTheScreen()
  })

  it('sem nada: diz que só o online aparece', async () => {
    jest.mocked(fetchActivities).mockResolvedValue({})
    await render(<ActivitySection />)
    expect(await screen.findByText('Nada aparece agora: para os outros você está só online.')).toBeOnTheScreen()
  })
})
