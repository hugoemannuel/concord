const mockPush = jest.fn()
const mockDismissTo = jest.fn()
jest.mock('expo-router', () => ({ router: { push: (...a: unknown[]) => mockPush(...a), dismissTo: (...a: unknown[]) => mockDismissTo(...a) } }))
jest.mock('../../../shared/lib/openWeb', () => ({ openWeb: jest.fn() }))

import { openWeb } from '../../../shared/lib/openWeb'
import { openLink } from './openLink'

const WEB = 'https://app-salinha.bhrx.com.br'
const TOKEN = 'a'.repeat(43)
const SERVER = '11111111-2222-4333-8444-555555555555'

describe('link tocado numa mensagem', () => {
  beforeEach(() => jest.clearAllMocks())

  // Regressão: convite e servidor abriam o navegador do celular.
  it.each([
    ['convite', '/convite/turma-da-bia', '/convite/TURMADABIA'],
    ['servidor', `/servers/${SERVER}`, `/servidor/${SERVER}`],
    ['visitante', `/visitante/${TOKEN}`, `/visitante/${TOKEN}`],
    ['bot', `/bots/${SERVER}/adicionar`, `/bots/${SERVER}/adicionar`],
    ['plugin', `/plugins/${SERVER}`, `/plugins/${SERVER}`]
  ])('%s nosso abre no app', (_name, link, path) => {
    openLink(WEB + link)
    expect(mockPush).toHaveBeenCalledWith(path)
    expect(openWeb).not.toHaveBeenCalled()
  })

  it('o endereço do app web volta para o início', () => {
    openLink(WEB)
    expect(mockDismissTo).toHaveBeenCalledWith('/')
  })

  it('o mesmo caminho em outro site abre a página por cima do app', () => {
    const other = `https://exemplo.com/servers/${SERVER}`
    openLink(other)
    expect(mockPush).not.toHaveBeenCalled()
    expect(openWeb).toHaveBeenCalledWith(other)
  })
})
