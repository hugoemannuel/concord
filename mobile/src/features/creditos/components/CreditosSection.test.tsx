import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { fetchCredits, fetchEntries } from '../api/creditos'
import { CreditosSection } from './CreditosSection'

jest.mock('../api/creditos', () => ({ ...jest.requireActual('../api/creditos'), fetchCredits: jest.fn(), fetchEntries: jest.fn() }))

const entries = Array.from({ length: 20 }, (_, i) => ({ id: 100 - i, kind: 'gasto' as const, amount_cents: -100, method: '', description: `Gasto ${i}`, created_at: '2026-12-06T10:00:00' }))

describe('CreditosSection', () => {
  it('saldo, extrato e carregar mais', async () => {
    jest.mocked(fetchCredits).mockResolvedValue({ enabled: true, balance_cents: 2550, entries })
    jest.mocked(fetchEntries).mockResolvedValue([{ id: 1, kind: 'recarga', amount_cents: 5000, method: 'pix', description: '', created_at: '2026-12-01T10:00:00' }])
    await render(<CreditosSection />)
    expect(await screen.findByText('25,5 pontos')).toBeOnTheScreen()
    expect(screen.getByText('Gasto 0')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Carregar mais' }))
    await waitFor(() => expect(screen.getByText('Compra por Pix')).toBeOnTheScreen())
    expect(fetchEntries).toHaveBeenCalledWith(81)
    expect(screen.queryByRole('button', { name: 'Carregar mais' })).toBeNull()
  })

  it('sem lançamentos', async () => {
    jest.mocked(fetchCredits).mockResolvedValue({ enabled: true, balance_cents: 0, entries: [] })
    await render(<CreditosSection />)
    expect(await screen.findByText('Nada por aqui ainda.')).toBeOnTheScreen()
  })
})
