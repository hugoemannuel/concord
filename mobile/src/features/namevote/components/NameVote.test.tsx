import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { openBrowserAsync } from 'expo-web-browser'
import { ApiError } from '../../../shared/api/client'
import type { WsEvent } from '../../../shared/api/ws'
import { markAnnouncementSeen } from '../../announcements/lib/seenAnnouncements'
import { useAuthStore } from '../../auth/store/authStore'
import { openLink } from '../../bots/lib/openLink'
import { SALINHA_BOT_USER_ID } from '../../music/lib/bots'
import { fetchNameVote, removeName, suggestName, unvoteName, voteName, type NameVoteView } from '../api/nameVote'
import { useNameVoteStore } from '../store/nameVoteStore'
import { NameVoteFirstTime, NameVoteHost } from './NameVoteHost'
import { NameVoteInviteEmbed } from './NameVoteInviteEmbed'

let mockEmit: (event: WsEvent) => void = () => {}
jest.mock('../../../shared/api/ws', () => ({ onWsEvent: (l: (e: WsEvent) => void) => ((mockEmit = l), () => {}) }))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }))
jest.mock('../../announcements/lib/seenAnnouncements', () => ({ markAnnouncementSeen: jest.fn() }))
jest.mock('../api/nameVote', () => ({
  NAME_VOTE_EVENT: 'name_vote:update',
  fetchNameVote: jest.fn(),
  suggestName: jest.fn(),
  voteName: jest.fn(),
  unvoteName: jest.fn(),
  removeName: jest.fn(),
  requestNameVoteInvite: jest.fn(() => Promise.resolve())
}))

const option = (id: string, name: string, votes: number, created_at: string) => ({ id, name, votes, created_at, author_username: 'marina' })
const view = (over: Partial<NameVoteView> = {}): NameVoteView => ({
  ends_at: '2026-12-16T02:59:00Z',
  closed: false,
  options: [option('n1', 'Toca', 1, '2026-12-01T10:00:00Z'), option('n2', 'Papo', 3, '2026-12-02T10:00:00Z')],
  total: 4,
  my_vote: null,
  my_suggestions: 0,
  can_moderate: false,
  ...over
})
const link = 'https://s.exemplo/votacao-nome'

async function openWith(over: Partial<NameVoteView> = {}) {
  jest.mocked(fetchNameVote).mockResolvedValue(view(over))
  await render(<NameVoteHost />)
  await waitFor(() => expect(useNameVoteStore.getState().view).not.toBeNull())
  await act(async () => openLink(link))
}

beforeEach(() => {
  jest.clearAllMocks()
  useNameVoteStore.getState().reset()
  useAuthStore.setState({ status: 'signedIn' })
})

describe('votação do nome', () => {
  it('o link do convite abre a janela; votar, trocar e tirar o voto', async () => {
    await openWith()
    expect(screen.getByText('Votação aberta até 15 de dezembro')).toBeOnTheScreen()
    expect(screen.getByText('por @marina · 3 votos · 75%')).toBeOnTheScreen()
    jest.mocked(voteName).mockResolvedValue(view({ my_vote: 'n1' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Votar em Toca' }))
    expect(voteName).toHaveBeenCalledWith('n1')
    expect(await screen.findByText('Você pode trocar o voto até 15/12.')).toBeOnTheScreen()
    jest.mocked(unvoteName).mockResolvedValue(view())
    await fireEvent.press(screen.getByRole('button', { name: 'Tirar meu voto de Toca' }))
    expect(await screen.findByRole('button', { name: 'Votar em Toca' })).toBeOnTheScreen()
  })

  it('sugerir: recusado, diz por quê e o nome fica; aceito, limpa o campo', async () => {
    await openWith()
    jest.mocked(suggestName).mockRejectedValueOnce(new ApiError(409, 'x', 'limit'))
    await fireEvent.changeText(screen.getByLabelText('Sugerir um nome'), 'Roda')
    await fireEvent.press(screen.getByRole('button', { name: 'Sugerir' }))
    expect(await screen.findByText('Você já sugeriu 2 nomes.')).toBeOnTheScreen()
    expect(screen.getByLabelText('Sugerir um nome').props.value).toBe('Roda')
    jest.mocked(suggestName).mockResolvedValueOnce({ outcome: 'added', option_id: 'n3', view: view({ my_suggestions: 1 }) })
    await fireEvent.press(screen.getByRole('button', { name: 'Sugerir' }))
    expect(await screen.findByText('“Roda” entrou na lista. Agora é com a galera!')).toBeOnTheScreen()
    expect(screen.getByLabelText('Sugerir um nome').props.value).toBe('')
  })

  it('a contagem muda ao vivo; quem modera remove', async () => {
    await openWith({ can_moderate: true })
    await act(async () => mockEmit({ type: 'name_vote:update', payload: { ends_at: view().ends_at, closed: false, options: [option('n1', 'Toca', 9, '2026-12-01T10:00:00Z')], total: 9 } }))
    expect(screen.getByText('1 nome · 9 votos')).toBeOnTheScreen()
    jest.mocked(removeName).mockResolvedValue(view({ options: [], total: 0 }))
    await fireEvent.press(screen.getByRole('button', { name: 'Remover Toca' }))
    expect(removeName).toHaveBeenCalledWith('n1')
  })

  it('encerrada: só mostra o resultado', async () => {
    await openWith({ closed: true })
    expect(screen.getByText('Votação encerrada')).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Sugerir' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Votar em Toca' })).toBeNull()
    await fireEvent.press(screen.getByRole('button', { name: 'Pronto' }))
    expect(screen.queryByText('Votação encerrada')).toBeNull()
  })

  it('abre sozinha uma vez; fechar guarda que já viu', async () => {
    jest.mocked(fetchNameVote).mockResolvedValue(view())
    await render(
      <>
        <NameVoteHost />
        <NameVoteFirstTime seen={[]} />
      </>
    )
    await fireEvent.press(await screen.findByRole('button', { name: 'Votar depois' }))
    expect(markAnnouncementSeen).toHaveBeenCalledWith('votacao-nome:2026-12-16T02:59:00Z')
    expect(screen.queryByText('Qual vai ser o novo nome da Salinha?')).toBeNull()
  })

  it('já vista neste aparelho: não abre sozinha', async () => {
    jest.mocked(fetchNameVote).mockResolvedValue(view())
    await render(
      <>
        <NameVoteHost />
        <NameVoteFirstTime seen={['votacao-nome:2026-12-16T02:59:00Z']} />
      </>
    )
    await waitFor(() => expect(useNameVoteStore.getState().view).not.toBeNull())
    expect(useNameVoteStore.getState().open).toBe(false)
  })

  it('o convite na DM vira cartão só na mensagem do Salinha Bot', async () => {
    useNameVoteStore.setState({ view: view() })
    const { rerender } = await render(<NameVoteInviteEmbed content={`Vote: ${link}`} authorId="ana" />)
    expect(screen.queryByText('Votação do novo nome da Salinha')).toBeNull()
    await rerender(<NameVoteInviteEmbed content={`Vote: ${link}`} authorId={SALINHA_BOT_USER_ID} />)
    expect(screen.getByText('1º · 75%')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Votar ou sugerir' }))
    expect(useNameVoteStore.getState().open).toBe(true)
  })

  it('sem votação ligada, o link vai para o navegador', () => {
    const openURL = jest.mocked(openBrowserAsync)
    openLink(link)
    expect(openURL).toHaveBeenCalledWith(link, expect.anything())
  })
})
