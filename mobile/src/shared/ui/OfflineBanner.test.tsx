import { render, screen } from '@testing-library/react-native'
import { useNetworkStore } from '../store/networkStore'
import { OfflineBanner } from './OfflineBanner'

jest.mock('../theme/savedTheme', () => ({ savedTheme: () => ({ scheme: 'light', colors: { bgApp: '#f3f3f4' } }) }))

describe('OfflineBanner', () => {
  it('online: não mostra nada', async () => {
    useNetworkStore.setState({ online: true })
    await render(<OfflineBanner />)
    expect(screen.queryByText('Sem conexão')).toBeNull()
  })

  it('offline: mostra "Sem conexão"', async () => {
    useNetworkStore.setState({ online: false })
    await render(<OfflineBanner />)
    // Regressão: no tema claro o texto saía quase branco em cima do amarelo.
    expect(screen.getByText('Sem conexão')).toHaveStyle({ color: '#121214' })
  })
})
