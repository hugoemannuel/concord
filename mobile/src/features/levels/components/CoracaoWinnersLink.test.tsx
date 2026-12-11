import { fireEvent, render, screen } from '@testing-library/react-native'
import { useApoioStore } from '../../apoio/store/apoioStore'
import { useBadgeStore } from '../store/badgeStore'
import { CoracaoWinnersLink } from './CoracaoWinnersLink'

jest.mock('../../apoio/api/apoio', () => ({ ...jest.requireActual('../../apoio/api/apoio'), fetchApoio: jest.fn().mockResolvedValue(null) }))

describe('CoracaoWinnersLink', () => {
  it('nas outras badges não mostra nada', async () => {
    await render(<CoracaoWinnersLink category="top10" />)
    expect(screen.queryByRole('button', { name: 'Ver os 10' })).toBeNull()
  })

  it('na Coração da Salinha, "Ver os 10" fecha as badges e abre o ranking da campanha', async () => {
    const closeModal = jest.spyOn(useBadgeStore.getState(), 'closeModal')
    await render(<CoracaoWinnersLink category="coracao" />)
    await fireEvent.press(screen.getByRole('button', { name: 'Ver os 10' }))
    expect(closeModal).toHaveBeenCalled()
    expect(useApoioStore.getState().open).toBe(true)
  })
})
