import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { getAgeGate, undoAgeGate } from '../api/ageGate'
import { useAgeGateStore } from '../store/ageGateStore'
import { AgeGateSettings } from './AgeGateSettings'

jest.mock('../api/ageGate', () => ({ getAgeGate: jest.fn(), confirmAgeGate: jest.fn(), undoAgeGate: jest.fn() }))

beforeEach(() => {
  jest.clearAllMocks()
  useAgeGateStore.getState().reset()
})

describe('AgeGateSettings', () => {
  it('desfaz a confirmação', async () => {
    jest.mocked(getAgeGate).mockResolvedValue({ status: 'confirmed' })
    jest.mocked(undoAgeGate).mockResolvedValue({ status: 'none' })
    await render(<AgeGateSettings />)
    await fireEvent.press(await screen.findByRole('button', { name: 'Desfazer' }))
    await waitFor(() => expect(screen.getByText(/ainda não confirmou/)).toBeOnTheScreen())
    expect(screen.queryByRole('button', { name: 'Desfazer' })).toBeNull()
  })

  it('menor de idade vê o motivo, sem botão', async () => {
    jest.mocked(getAgeGate).mockResolvedValue({ status: 'underage' })
    await render(<AgeGateSettings />)
    expect(await screen.findByText(/menos de 18 anos/)).toBeOnTheScreen()
  })
})
