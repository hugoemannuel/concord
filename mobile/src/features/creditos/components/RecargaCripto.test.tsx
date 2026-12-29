import { act, fireEvent, render, screen } from '@testing-library/react-native'
import * as Clipboard from 'expo-clipboard'
import { createTopUp, fetchCoins, fetchCredits } from '../api/creditos'
import { resetCreditos } from '../store/creditosLive'
import { CreditosSection } from './CreditosSection'
import { creditsView, pixTopUp } from './creditosFixtures'

jest.mock('../api/creditos', () => ({ ...jest.requireActual('../api/creditos'), fetchCredits: jest.fn(), fetchCoins: jest.fn(), createTopUp: jest.fn() }))
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn(async () => true) }))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))

const press = (name: string | RegExp): Promise<void> => act(async () => void fireEvent.press(screen.getByRole('button', { name })))

beforeEach(() => {
  jest.clearAllMocks()
  resetCreditos()
})

it('Cripto: moeda abaixo do mínimo não dá para escolher; a escolhida mostra o endereço para copiar', async () => {
  jest.mocked(fetchCredits).mockResolvedValue(creditsView({ providers: { stripe: true, crypto: true } }))
  jest.mocked(fetchCoins).mockResolvedValue([
    { code: 'usdttrc20', label: 'USDT', network: 'Tron', min_cents: 1000 },
    { code: 'btc', label: 'Bitcoin', network: 'Bitcoin', min_cents: 9000 }
  ])
  const pay = { amount: '1.85', currency: 'usdttrc20', address: 'TEnderecoDeTeste', network: 'trx', memo: '' }
  jest.mocked(createTopUp).mockResolvedValue(pixTopUp({ provider: 'nowpayments', method: 'crypto', url: '', pix: undefined, pay }))
  await render(<CreditosSection />)
  await screen.findByText('Seu saldo')
  await press('Comprar pontos')
  await press(/^Cripto/)
  await press('Continuar para o pagamento')
  expect(screen.getByRole('button', { name: /Bitcoin.*mínimo R\$ 90,00/ })).toBeDisabled()
  await press(/USDT/)
  expect(createTopUp).toHaveBeenCalledWith({ amount_cents: 1000, method: 'crypto', coin: 'usdttrc20' })
  expect(screen.getByText('TEnderecoDeTeste')).toBeOnTheScreen()
  await press('Copiar endereço')
  expect(Clipboard.setStringAsync).toHaveBeenCalledWith('TEnderecoDeTeste')
})
