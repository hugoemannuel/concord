import { act, fireEvent, render, screen } from '@testing-library/react-native'
import * as Clipboard from 'expo-clipboard'
import { useToastStore } from '../../../shared/store/toastStore'
import { useFriendsStore } from '../../friends/store/friendsStore'
import { cancelTopUp, createTopUp, createTransfer, fetchCredits, fetchEntries } from '../api/creditos'
import { resetCreditos } from '../store/creditosLive'
import { useRecargaStore } from '../store/recargaStore'
import { creditsEntry, creditsView, pixTopUp } from './creditosFixtures'
import { CreditosSection } from './CreditosSection'

jest.mock('../api/creditos', () => ({
  ...jest.requireActual('../api/creditos'),
  fetchCredits: jest.fn(),
  fetchEntries: jest.fn(),
  createTopUp: jest.fn(),
  cancelTopUp: jest.fn(),
  createTransfer: jest.fn()
}))
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn(async () => true) }))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))

const press = (name: string): Promise<void> => act(async () => void fireEvent.press(screen.getByRole('button', { name })))
const type = (label: string, text: string): Promise<void> => act(async () => void fireEvent.changeText(screen.getByLabelText(label), text))

const open = async (over: Parameters<typeof creditsView>[0] = {}): Promise<void> => {
  jest.mocked(fetchCredits).mockResolvedValue(creditsView(over))
  await render(<CreditosSection />)
  await screen.findByText('Seu saldo')
}

beforeEach(() => {
  jest.clearAllMocks()
  resetCreditos()
})

describe('Pontos: saldo e extrato', () => {
  const entries = Array.from({ length: 20 }, (_, i) => creditsEntry({ id: 100 - i, description: `Gasto ${i}` }))

  it('"Carregar mais" que falha avisa e deixa tentar de novo', async () => {
    await open({ entries })
    expect(screen.getByText('25,5 pontos')).toBeOnTheScreen()
    jest.mocked(fetchEntries).mockRejectedValueOnce(new Error('offline')).mockResolvedValue([creditsEntry({ id: 1, kind: 'recarga', method: 'pix', amount_cents: 5000 })])
    await press('Carregar mais')
    expect(screen.getByText('Não foi possível carregar mais.')).toBeOnTheScreen()
    expect(screen.getByText('Gasto 19')).toBeOnTheScreen()
    await press('Tentar de novo')
    expect(fetchEntries).toHaveBeenLastCalledWith(81)
    // A lista só desenha o que está perto da tela: rola até o fim.
    const list = screen.getByTestId('extrato')
    const scroll = { contentOffset: { x: 0, y: 1200 }, contentSize: { width: 360, height: 2000 }, layoutMeasurement: { width: 360, height: 800 } }
    await act(async () => {
      fireEvent(list, 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 360, height: 800 } } })
      fireEvent(list, 'contentSizeChange', 360, 2000)
      fireEvent.scroll(list, { nativeEvent: scroll })
    })
    expect(await screen.findByText('Compra por Pix')).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Carregar mais' })).toBeNull()
  })

  it('sem rede na abertura: avisa e tenta de novo', async () => {
    jest.mocked(fetchCredits).mockRejectedValueOnce(new Error('offline')).mockResolvedValue(creditsView())
    await render(<CreditosSection />)
    expect(await screen.findByText('Não foi possível carregar os pontos.')).toBeOnTheScreen()
    await press('Tentar de novo')
    expect(screen.getByText('Nada por aqui ainda.')).toBeOnTheScreen()
  })

  it('puxar para atualizar traz o saldo novo; sem rede, avisa e o que estava na tela fica', async () => {
    await open({ entries })
    const pull = () => act(async () => screen.getByTestId('extrato').props.refreshControl.props.onRefresh())
    jest.mocked(fetchCredits).mockResolvedValue(creditsView({ entries, balance_cents: 9900 }))
    await pull()
    expect(screen.getByText('99 pontos')).toBeOnTheScreen()
    jest.mocked(fetchCredits).mockRejectedValue(new Error('offline'))
    await pull()
    expect(useToastStore.getState().current?.text).toBe('Não foi possível atualizar. Tente de novo.')
    expect(screen.getByText('99 pontos')).toBeOnTheScreen()
  })

  it('compra desligada no servidor: só o extrato e o presente do próprio saldo', async () => {
    await open({ enabled: false, can_top_up: false })
    expect(screen.queryByRole('button', { name: 'Comprar pontos' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Enviar presente' })).toBeEnabled()
  })
})

describe('Comprar pontos', () => {
  it('Pix: valor, QR com copiar, e o recebido quando o aviso chega', async () => {
    await open()
    await press('Comprar pontos')
    jest.mocked(createTopUp).mockResolvedValue(pixTopUp())
    await press('Pix')
    await act(async () => void fireEvent.press(screen.getByRole('radio', { name: '25 pontos, R$ 25,00' })))
    await press('Continuar para o pagamento')
    expect(createTopUp).toHaveBeenCalledWith({ amount_cents: 2500, method: 'pix' })
    expect(screen.getByLabelText('QR code do Pix')).toBeOnTheScreen()
    await press('Copiar código')
    expect(Clipboard.setStringAsync).toHaveBeenCalledWith('000201pix')
    expect(screen.getByRole('button', { name: 'Copiado' })).toBeOnTheScreen()
    await act(async () => useRecargaStore.getState().handleWsEvent({ type: 'creditos:recarga', payload: { id: 'p1', status: 'paid' } }))
    expect(screen.getByText('Pagamento recebido. 25 pontos entraram no seu saldo.')).toBeOnTheScreen()
  })

  it('"Outro" fora do limite não segue', async () => {
    await open()
    await press('Comprar pontos')
    await press('Pix')
    await act(async () => void fireEvent.press(screen.getByRole('radio', { name: 'Outro' })))
    await type('Pontos', '2')
    expect(screen.getByText('Escolha um número inteiro de 5 a 1.000 pontos.')).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Continuar para o pagamento' })).toBeDisabled()
  })
})

it('pagamento pendente: Cancelar pede confirmação; Continuar reabre o mesmo Pix', async () => {
  await open({ pending: [pixTopUp()] })
  expect(screen.getByText('Pix · 25 pontos · R$ 25,00')).toBeOnTheScreen()
  await press('Cancelar')
  expect(cancelTopUp).not.toHaveBeenCalled()
  await press('Voltar')
  await press('Continuar')
  expect(screen.getByLabelText('QR code do Pix')).toBeOnTheScreen()
})

it('Enviar presente com meus pontos: amigo, valor, confirmação e enviado', async () => {
  useFriendsStore.setState({ status: 'ready', friends: [{ id: 'u2', username: 'bia', display_name: 'Bia' }] })
  jest.mocked(createTransfer).mockResolvedValue({ entry: creditsEntry(), balance_cents: 1550 })
  await open()
  await press('Enviar presente')
  await press('Bia')
  await type('Quantos pontos você quer dar?', '10')
  await type('Mensagem (opcional)', 'valeu')
  await press('Continuar')
  await press('Usar meus pontos, Você pode enviar até 25 pontos.')
  expect(createTransfer).not.toHaveBeenCalled()
  expect(screen.getByText('Enviar 10 pontos para Bia? Não dá para desfazer.')).toBeOnTheScreen()
  await press('Enviar')
  expect(createTransfer).toHaveBeenCalledWith(expect.objectContaining({ to_user_id: 'u2', amount_cents: 1000, message: 'valeu' }))
  expect(screen.getByText('Presente enviado para Bia.')).toBeOnTheScreen()
})
