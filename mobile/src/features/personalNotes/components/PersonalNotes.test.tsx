import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { useToastStore } from '../../../shared/store/toastStore'
import { useAuthStore } from '../../auth/store/authStore'
import { useFriendsStore } from '../../friends/store/friendsStore'
import * as api from '../api/personalNotes'
import { forgetDrafts } from '../lib/draftQueue'
import { useFriendNicknameStore } from '../store/friendNicknameStore'
import { usePersonalNoteStore } from '../store/personalNoteStore'
import { PersonalNotes } from './PersonalNotes'

jest.mock('expo-secure-store')
jest.mock('../api/personalNotes')

const mocked = jest.mocked(api)
const ana = { id: 'ana', username: 'ana01', display_name: 'Ana' }
const note = () => screen.getByLabelText('Nota')
const nickname = () => screen.getByLabelText('Apelido de amigo')

beforeEach(() => {
  // Só estes: resetAllMocks tiraria o AppState do mock do React Native.
  for (const mock of [mocked.getPersonalNote, mocked.putPersonalNote, mocked.putFriendNickname]) mock.mockReset()
  mocked.getPersonalNote.mockResolvedValue({ note: 'deve um café' })
  mocked.putPersonalNote.mockImplementation(async (_id, text) => ({ note: text.trim() }))
  mocked.putFriendNickname.mockImplementation(async (_id, text) => ({ nickname: text.trim() }))
  useAuthStore.setState({ user: { id: 'eu', username: 'eu', display_name: 'Eu', email: 'e@x.co' } })
  useFriendsStore.setState({ friends: [ana], pending: [], blocked: [] })
  useFriendNicknameStore.getState().reset()
  usePersonalNoteStore.getState().reset()
  forgetDrafts()
})

describe('PersonalNotes', () => {
  it('mostra a nota salva e grava as duas ao sair do campo', async () => {
    await render(<PersonalNotes profile={ana} />)
    await waitFor(() => expect(note()).toHaveDisplayValue('deve um café'))
    await fireEvent.changeText(note(), 'pagou ')
    await fireEvent(note(), 'blur')
    expect(mocked.putPersonalNote).toHaveBeenCalledWith('ana', 'pagou ')
    await waitFor(() => expect(note()).toHaveDisplayValue('pagou'))

    await fireEvent.changeText(nickname(), 'Prima')
    await fireEvent(nickname(), 'blur')
    await waitFor(() => expect(useFriendNicknameStore.getState().nicknames).toEqual({ ana: 'Prima' }))
  })

  it('sair do campo sem mudar nada não grava', async () => {
    await render(<PersonalNotes profile={ana} />)
    await waitFor(() => expect(note()).toHaveDisplayValue('deve um café'))
    await fireEvent(note(), 'blur')
    await fireEvent(nickname(), 'blur')
    expect(mocked.putPersonalNote).not.toHaveBeenCalled()
    expect(mocked.putFriendNickname).not.toHaveBeenCalled()
  })

  it('voltar de tela com o texto pela metade grava uma vez, na pessoa certa', async () => {
    const view = await render(<PersonalNotes profile={ana} />)
    await waitFor(() => expect(note()).toHaveDisplayValue('deve um café'))
    await fireEvent.changeText(note(), 'pela metade')
    await act(async () => view.unmount())
    expect(mocked.putPersonalNote.mock.calls).toEqual([['ana', 'pela metade']])
  })

  it('trocar de pessoa grava a anterior e não leva o texto para a nova', async () => {
    const view = await render(<PersonalNotes profile={ana} />)
    await waitFor(() => expect(note()).toHaveDisplayValue('deve um café'))
    await fireEvent.changeText(note(), 'da ana')
    mocked.getPersonalNote.mockResolvedValue({ note: '' })
    await view.rerender(<PersonalNotes profile={{ id: 'bia', username: 'bia', display_name: 'Bia' }} />)
    expect(mocked.putPersonalNote.mock.calls).toEqual([['ana', 'da ana']])
    await waitFor(() => expect(note()).toHaveDisplayValue(''))
    // Bia não é amiga: só a nota.
    expect(screen.queryByLabelText('Apelido de amigo')).toBeNull()
  })

  it('falha ao gravar avisa e mantém o texto', async () => {
    mocked.putPersonalNote.mockRejectedValue(new Error('offline'))
    await render(<PersonalNotes profile={ana} />)
    await waitFor(() => expect(note()).toHaveDisplayValue('deve um café'))
    await fireEvent.changeText(note(), 'novo')
    await fireEvent(note(), 'blur')
    await waitFor(() => expect(useToastStore.getState().current?.text).toBe('Não foi possível salvar a nota.'))
    expect(note()).toHaveDisplayValue('novo')
  })

  it('falhou com a tela já fechada: ao abrir de novo o texto está lá', async () => {
    mocked.putPersonalNote.mockRejectedValueOnce(new Error('offline'))
    const view = await render(<PersonalNotes profile={ana} />)
    await waitFor(() => expect(note()).toHaveDisplayValue('deve um café'))
    await fireEvent.changeText(note(), 'texto longo')
    await act(async () => view.unmount())
    await render(<PersonalNotes profile={ana} />)
    expect(note()).toHaveDisplayValue('texto longo')
    await fireEvent(note(), 'blur')
    await waitFor(() => expect(usePersonalNoteStore.getState().notes.ana).toBe('texto longo'))
  })

  it('nota que não carregou não abre campo vazio; tentar de novo traz ela', async () => {
    mocked.getPersonalNote.mockRejectedValueOnce(new Error('offline'))
    await render(<PersonalNotes profile={ana} />)
    const retry = await screen.findByRole('button', { name: 'Tentar de novo' })
    expect(screen.queryByLabelText('Nota')).toBeNull()
    await fireEvent.press(retry)
    await waitFor(() => expect(note()).toHaveDisplayValue('deve um café'))
  })

  it('no meu perfil e no de bot não aparece', async () => {
    const view = await render(<PersonalNotes profile={{ ...ana, id: 'eu' }} />)
    expect(screen.queryByText('Só você vê.')).toBeNull()
    await view.rerender(<PersonalNotes profile={{ ...ana, id: 'bot', is_bot: true }} />)
    expect(screen.queryByText('Só você vê.')).toBeNull()
    expect(mocked.getPersonalNote).not.toHaveBeenCalled()
  })
})
