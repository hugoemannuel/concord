import { fireEvent, render, screen } from '@testing-library/react-native'
import { ANNOUNCEMENTS } from '../../announcements/lib/registry'
import { usePublishMatchStore } from '../store/publishMatchStore'
import { SALINHAS_ANNOUNCEMENT_ID, SalinhasEmJogoAnnouncement } from './SalinhasEmJogoAnnouncement'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))

describe('anúncio do Salinhas em Jogo', () => {
  it('ensina os 4 passos e o botão fecha e abre o formulário', async () => {
    const onClose = jest.fn()
    await render(<SalinhasEmJogoAnnouncement onClose={onClose} onOpen={jest.fn()} />)
    expect(screen.getByText('Salinhas em Jogo: jogue contra outros servidores')).toBeOnTheScreen()
    expect(screen.getByText('Na hora, entre na call')).toBeOnTheScreen()
    await fireEvent.press(screen.getByText('Publicar minha primeira partida'))
    expect(onClose).toHaveBeenCalled()
    expect(usePublishMatchStore.getState().target).toBe('all')
  })

  it('está na lista dos anúncios', () => {
    expect(ANNOUNCEMENTS.map((a) => a.id)).toContain(SALINHAS_ANNOUNCEMENT_ID)
  })
})
