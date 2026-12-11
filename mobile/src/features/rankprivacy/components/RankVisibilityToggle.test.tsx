import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { fetchRankVisibility, setRankVisibility } from '../api/rankVisibility'
import { RankVisibilityToggle } from './RankVisibilityToggle'

jest.mock('../api/rankVisibility', () => ({ fetchRankVisibility: jest.fn(), setRankVisibility: jest.fn() }))

describe('RankVisibilityToggle', () => {
  it('carrega ligada, mostra a explicação e grava ao desligar', async () => {
    jest.mocked(fetchRankVisibility).mockResolvedValue({ show: true })
    jest.mocked(setRankVisibility).mockResolvedValue({ show: false })
    await render(<RankVisibilityToggle />)
    expect(screen.getByText('Aparecer nos ranks')).toBeOnTheScreen()
    expect(
      screen.getByText('Desligado, você continua na sua posição, mas aparece como Pessoa oculta, sem nome nem foto. Vale para todos os ranks, inclusive o da campanha de apoio.')
    ).toBeOnTheScreen()
    const sw = await screen.findByRole('switch')
    await waitFor(() => expect(sw).not.toBeDisabled())
    await fireEvent(sw, 'valueChange', false)
    await waitFor(() => expect(setRankVisibility).toHaveBeenCalledWith(false))
  })
})
