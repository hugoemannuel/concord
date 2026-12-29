import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { ApiError } from '../../../shared/api/client'
import { useToastStore } from '../../../shared/store/toastStore'
import { setGithubUsername } from '../api/proposals'
import { useProposalStore } from '../store/proposalStore'
import { GithubUsernameSheet } from './GithubUsernameSheet'

jest.mock('expo-secure-store')
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../api/proposals')

const onClose = jest.fn()
const type = (text: string) => act(async () => void fireEvent.changeText(screen.getByLabelText('Usuário do GitHub'), text))
const save = () => act(async () => void fireEvent.press(screen.getByRole('button', { name: 'Salvar' })))

beforeEach(() => {
  jest.clearAllMocks()
  useToastStore.setState(useToastStore.getInitialState(), true)
  useProposalStore.getState().reset()
})

it('usuário inválido não é enviado; o certo salva e fecha', async () => {
  jest.mocked(setGithubUsername).mockResolvedValue('ana-dev')
  await render(<GithubUsernameSheet onClose={onClose} />)
  await type('ana dev')
  expect(screen.getByText('Use o usuário do GitHub (letras, números e hífen).')).toBeOnTheScreen()
  await save()
  expect(setGithubUsername).not.toHaveBeenCalled()
  await type('ana-dev')
  await save()
  expect(setGithubUsername).toHaveBeenCalledWith('ana-dev')
  expect(useProposalStore.getState().githubUsername).toBe('ana-dev')
  expect(onClose).toHaveBeenCalled()
})

it('não salvou: avisa e a folha continua aberta', async () => {
  jest.mocked(setGithubUsername).mockRejectedValue(new ApiError(500, 'Request failed'))
  await render(<GithubUsernameSheet onClose={onClose} />)
  await type('ana-dev')
  await save()
  expect(useToastStore.getState().current?.text).toBe('Não foi possível salvar.')
  expect(onClose).not.toHaveBeenCalled()
})
