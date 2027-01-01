import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { pullToRefresh } from '../../../../tests/mocks/pull'
import { fetchChangelog, type ChangelogRelease } from '../api/changelog'
import { ChangelogScreen } from './ChangelogScreen'

jest.mock('../api/changelog', () => ({ fetchChangelog: jest.fn() }))
jest.mock('../lib/buildDate', () => ({ buildDate: () => '2026-10-30T12:00:00Z' }))
const fetchMock = fetchChangelog as jest.Mock

const release: ChangelogRelease = {
  version: '1.4.0',
  released_at: '2026-10-29T12:00:00Z',
  summary: 'Chegou o app.',
  entries: [
    { kind: 'feature', text: 'Chamadas de voz' },
    { kind: 'fix', text: 'Notificações em segundo plano' }
  ]
}

describe('ChangelogScreen', () => {
  beforeEach(() => jest.clearAllMocks())

  it('lista as versões com novidades e correções', async () => {
    fetchMock.mockResolvedValue([release])
    await render(<ChangelogScreen onBack={() => {}} />)
    expect(await screen.findByText('v1.4.0')).toBeOnTheScreen()
    expect(screen.getByText('Chegou o app.')).toBeOnTheScreen()
    expect(screen.getByText('Chamadas de voz')).toBeOnTheScreen()
    expect(screen.getByText('Notificações em segundo plano')).toBeOnTheScreen()
  })

  it('versões sem notas viram uma linha só', async () => {
    const quiet = { ...release, summary: '', entries: [] }
    fetchMock.mockResolvedValue([release, { ...quiet, version: '1.3.0' }, { ...quiet, version: '1.2.0' }])
    await render(<ChangelogScreen onBack={() => {}} />)
    expect(await screen.findByText('v1.3.0 a v1.2.0 · sem mudanças visíveis')).toBeOnTheScreen()
  })

  it('marca a versão deste app, mesmo sem notas e com outra mais nova publicada', async () => {
    const newer = { ...release, version: '1.5.0', released_at: '2026-11-10T12:00:00Z' }
    fetchMock.mockResolvedValue([newer, { ...release, summary: '', entries: [] }])
    await render(<ChangelogScreen onBack={() => {}} />)
    expect(await screen.findAllByText('Você está aqui')).toHaveLength(1)
    expect(screen.getByText('Sem notas para esta versão.')).toBeOnTheScreen()
  })

  it('sem versões publicadas, avisa', async () => {
    fetchMock.mockResolvedValue([])
    await render(<ChangelogScreen onBack={() => {}} />)
    expect(await screen.findByText('Nenhuma versão publicada ainda.')).toBeOnTheScreen()
  })

  it('erro de rede mostra o aviso e permite tentar de novo', async () => {
    fetchMock.mockRejectedValueOnce(new Error('x')).mockResolvedValueOnce([release])
    await render(<ChangelogScreen onBack={() => {}} />)
    expect(await screen.findByText('Não foi possível carregar as novidades.')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }))
    await waitFor(() => expect(screen.getByText('v1.4.0')).toBeOnTheScreen())
  })

  it('voltar chama onBack', async () => {
    fetchMock.mockResolvedValue([])
    const onBack = jest.fn()
    await render(<ChangelogScreen onBack={onBack} />)
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }))
    expect(onBack).toHaveBeenCalled()
  })

  it('puxar para atualizar traz a versão nova; se falhar, a lista fica', async () => {
    fetchMock.mockResolvedValueOnce([release]).mockResolvedValueOnce([{ ...release, version: '1.5.0' }, release]).mockRejectedValueOnce(new Error('x'))
    await render(<ChangelogScreen onBack={() => {}} />)
    await screen.findByText('v1.4.0')
    await pullToRefresh('novidades')
    expect(screen.getByText('v1.5.0')).toBeOnTheScreen()
    await pullToRefresh('novidades')
    expect(screen.getByText('v1.5.0')).toBeOnTheScreen()
  })
})
