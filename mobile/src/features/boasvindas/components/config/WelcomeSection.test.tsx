import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { serverAccess } from '../../../servers/lib/serverAccess'
import { useServerRolesStore } from '../../../servers/store/serverRolesStore'
import { useServersStore } from '../../../servers/store/serversStore'
import { getWelcomeConfig, saveWelcomeConfig, type WelcomeConfig } from '../../api/boasVindas'
import { WelcomeSection } from './WelcomeSection'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../../api/boasVindas', () => ({ getWelcomeConfig: jest.fn(), saveWelcomeConfig: jest.fn() }))

const roles = [
  { id: 'todos', name: 'todos', position: 0, permissions: 0, is_default: true },
  { id: 'gamer', name: 'Gamer', position: 1, permissions: 0, is_default: false }
]
const access = serverAccess({ ownerId: 'eu', meId: 'eu', members: [{ user_id: 'eu' }], roles, channels: [], rulesPending: false })
const config = (over: Partial<WelcomeConfig> = {}): WelcomeConfig => ({ enabled: true, message: 'Oi', channel_ids: [], rules: ['Respeite'], questions: [], rules_version: 1, role_problems: {}, ...over })

async function open(value: WelcomeConfig) {
  jest.mocked(getWelcomeConfig).mockResolvedValue(value)
  jest.mocked(saveWelcomeConfig).mockImplementation(async (_id, { ask_again: _ask, ...input }) => ({ ...value, ...input }))
  await render(<WelcomeSection serverId="s1" access={access} />)
  await act(async () => {})
}

beforeEach(() => {
  jest.clearAllMocks()
  useServersStore.setState({ servers: [{ id: 's1', name: 'Sala', owner_id: 'eu' }], channelsByServer: { s1: [] } })
  useServerRolesStore.setState({ byServer: { s1: roles } })
})

describe('configurar as boas-vindas', () => {
  it('pergunta nova com cargo: só salva com os textos preenchidos', async () => {
    await open(config())
    expect(screen.queryByRole('button', { name: 'Salvar' })).toBeNull()
    await fireEvent.press(screen.getByRole('button', { name: 'Adicionar pergunta' }))
    expect(screen.getByText('Escreva o texto de cada pergunta.')).toBeOnTheScreen()
    await fireEvent.changeText(screen.getByLabelText('Texto da pergunta 1'), 'O que você joga?')
    await fireEvent.changeText(screen.getByLabelText('Resposta 1 da pergunta 1'), 'De tudo')
    await fireEvent.press(screen.getByRole('button', { name: 'Cargos da resposta 1 da pergunta 1: Dar um cargo (opcional)' }))
    await fireEvent.press(screen.getByRole('radio', { name: 'Gamer' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }))
    await act(async () => {})
    const [, sent] = jest.mocked(saveWelcomeConfig).mock.calls[0]
    expect(sent.questions[0].options[0]).toMatchObject({ text: 'De tudo', role_ids: ['gamer'] })
    expect(sent.ask_again).toBe(false)
  })

  it('mudou as regras: pergunta se pede novo aceite', async () => {
    await open(config())
    await fireEvent.changeText(screen.getByLabelText('Regra 1'), 'Respeite todos')
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }))
    expect(saveWelcomeConfig).not.toHaveBeenCalled()
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar e pedir aceite' }))
    await act(async () => {})
    expect(saveWelcomeConfig).toHaveBeenCalledWith('s1', expect.objectContaining({ rules: ['Respeite todos'], ask_again: true }))
  })

  it('a prévia anda pelos passos', async () => {
    await open(config())
    expect(screen.getByText('Passo 1 de 2')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: /^Prévia: / }))
    expect(screen.getByText('Regras do servidor')).toBeOnTheScreen()
  })
})
