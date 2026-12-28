import { act, fireEvent, render, screen } from '@testing-library/react-native'
import * as Clipboard from 'expo-clipboard'
import { AppState } from 'react-native'
import { fetchApoio, fetchDonation, type ApoioCharge, type ApoioView } from '../api/apoio'
import { useApoioStore } from '../store/apoioStore'
import { ApoioGate } from './ApoioGate'
import { ApoioRailButton, railLabel } from './ApoioRailButton'
import { ApoioStep, type ApoioStepProps } from './ApoioStep'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn().mockResolvedValue(true) }))
jest.mock('../api/apoio', () => ({
  ...jest.requireActual('../api/apoio'),
  fetchApoio: jest.fn().mockResolvedValue(null),
  createDonation: jest.fn(),
  fetchDonation: jest.fn()
}))

const view: ApoioView = {
  open: true,
  closed: false,
  ends_at: '2026-12-31T23:59:00-03:00',
  top: [
    { user_id: 'bia', username: 'bia', display_name: 'Bia', avatar_url: '', position: 1 },
    { user_id: 'cid', username: 'cid', display_name: '', avatar_url: '', position: 2 }
  ],
  my_position: 14,
  my_total_cents: 2500,
  can_donate: true,
  blocked: ''
}

const charge: ApoioCharge = {
  id: 'd1',
  amount_cents: 2500,
  qr_code: '00020126580014br.gov.bcb.pix',
  qr_base64: 'iVBORw0KGgo',
  expires_at: '2026-12-10T12:30:00Z',
  status: 'pending',
  position: 0
}

const base: ApoioStepProps = { view, step: 'amount', charge, busy: false, error: null, paidPosition: 2, copied: false, onDonate: jest.fn(), onCopy: jest.fn(), onClose: jest.fn() }
const step = (over: Partial<ApoioStepProps> = {}) => render(<ApoioStep {...base} {...over} />)

beforeEach(() => {
  jest.clearAllMocks()
  useApoioStore.getState().reset()
})

describe('passo do valor', () => {
  it('mostra o título, o texto, os valores e o botão aprovados', async () => {
    await step()
    expect(screen.getByText('Ajude a Salinha a se tornar real')).toBeOnTheScreen()
    expect(screen.getByText(/A Salinha é feita por pouca gente, no tempo livre\./)).toBeOnTheScreen()
    for (const v of ['R$ 5', 'R$ 10', 'R$ 25', 'R$ 50', 'Outro']) expect(screen.getByRole('button', { name: v })).toBeOnTheScreen()
    expect(screen.getByText('Ninguém vê quanto você deu, só a posição')).toBeOnTheScreen()
  })

  it('apoiar manda o valor escolhido (R$ 25 já vem marcado)', async () => {
    await step()
    await fireEvent.press(screen.getByRole('button', { name: 'Apoiar com Pix' }))
    expect(base.onDonate).toHaveBeenLastCalledWith(2500)
    await fireEvent.press(screen.getByRole('button', { name: 'R$ 10' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Apoiar com Pix' }))
    expect(base.onDonate).toHaveBeenLastCalledWith(1000)
  })

  it('"Outro" lê o valor digitado e barra fora do limite', async () => {
    await step()
    await fireEvent.press(screen.getByRole('button', { name: 'Outro' }))
    await fireEvent.changeText(screen.getByLabelText('Valor (de R$ 2 a R$ 1.000)'), '1')
    expect(screen.getByText('Escolha um valor entre R$ 2 e R$ 1.000.')).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Apoiar com Pix' })).toBeDisabled()
    await fireEvent.changeText(screen.getByLabelText('Valor (de R$ 2 a R$ 1.000)'), '12,50')
    await fireEvent.press(screen.getByRole('button', { name: 'Apoiar com Pix' }))
    expect(base.onDonate).toHaveBeenLastCalledWith(1250)
  })

  it('quem não pode apoiar vê o motivo no botão desativado', async () => {
    await step({ view: { ...view, can_donate: false, blocked: 'guest' } })
    expect(screen.getByRole('button', { name: 'Crie sua conta para apoiar' })).toBeDisabled()
  })

  it('mostra o erro do último envio como alerta', async () => {
    await step({ error: 'O Pix venceu. Gere outro para apoiar.' })
    expect(screen.getByRole('alert')).toHaveTextContent('O Pix venceu. Gere outro para apoiar.')
  })
})

describe('ranking', () => {
  it('Pessoa oculta: só a posição, sem nome', async () => {
    const top = [{ user_id: '', username: '', display_name: '', avatar_url: '', position: 1, hidden: true }]
    await step({ view: { ...view, top } })
    expect(screen.getByLabelText('1º, Pessoa oculta')).toBeOnTheScreen()
    expect(screen.getByText('Pessoa oculta')).toBeOnTheScreen()
  })

  it('lista posição e nome, sem valor de ninguém além do meu', async () => {
    await step()
    expect(screen.getByText('Top 10 agora')).toBeOnTheScreen()
    expect(screen.getByLabelText('1º, Bia')).toBeOnTheScreen()
    expect(screen.getByLabelText('2º, cid')).toBeOnTheScreen()
    expect(screen.getByText('Você está em 14º')).toBeOnTheScreen()
    expect(screen.getByText('Seu apoio até agora: R$ 25,00')).toBeOnTheScreen()
    expect(screen.getByText('Fecha em 31/12 às 23h59. Quem estiver no top 10 nessa hora ganha a badge para sempre.')).toBeOnTheScreen()
  })

  it('quem vê está no top 10: a linha dele fica marcada e a de baixo vira só a soma', async () => {
    await step({ view: { ...view, my_position: 2 } })
    expect(screen.getByLabelText('2º, cid')).toBeSelected()
    expect(screen.getByLabelText('1º, Bia')).not.toBeSelected()
    expect(screen.queryByText('Você está em 2º')).toBeNull()
    expect(screen.getByText('Seu apoio até agora: R$ 25,00')).toBeOnTheScreen()
  })

  it('fechada: top 10 final, sem o formulário, e quem ficou fora é agradecido', async () => {
    await step({ view: { ...view, open: false, closed: true, can_donate: false, my_position: 0, my_total_cents: 5000 } })
    expect(screen.getByText('A campanha fechou. Estes são os 10 que ganharam a badge Coração da Salinha.')).toBeOnTheScreen()
    expect(screen.getByText('Obrigado por ter apoiado a Salinha: sem gente assim, ela não existiria.')).toBeOnTheScreen()
    expect(screen.queryByText(/Fecha em/)).toBeNull()
    expect(screen.queryByRole('button', { name: 'Outro' })).toBeNull()
  })
})

describe('passo do Pix e do recebido', () => {
  it('mostra valor, QR, código e a espera', async () => {
    await step({ step: 'pix' })
    expect(screen.getByText('R$ 25,00 via Pix')).toBeOnTheScreen()
    expect(screen.getByText('Escaneie no app do banco ou copie o código. Vale por 30 minutos.')).toBeOnTheScreen()
    expect(screen.getByLabelText('QR code do Pix')).toBeOnTheScreen()
    expect(screen.getByText('00020126580014br.gov.bcb.pix')).toBeOnTheScreen()
    expect(screen.getByText('aguardando pagamento…')).toBeOnTheScreen()
    expect(screen.getByText('Pode fechar esta janela: quando cair, o Salinha Bot avisa você na DM.')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Copiar código' }))
    expect(base.onCopy).toHaveBeenCalled()
  })

  it('depois de copiar, avisa', async () => {
    await step({ step: 'pix', copied: true })
    expect(screen.getByRole('button', { name: 'Código copiado' })).toBeOnTheScreen()
  })

  it('sem cobrança volta ao passo do valor', async () => {
    await step({ step: 'pix', charge: null })
    expect(screen.getByRole('button', { name: 'Apoiar com Pix' })).toBeOnTheScreen()
  })

  it('recebido anuncia a posição', async () => {
    await step({ step: 'paid' })
    expect(screen.getByText('Recebido, obrigado! Você está em 2º.')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Fechar' }))
    expect(base.onClose).toHaveBeenCalled()
  })
})

describe('coração do trilho e janela', () => {
  it('rótulo com os dias que faltam; no último dia, "hoje"', () => {
    expect(railLabel(29)).toBe('Apoie a Salinha · fecha em 29 dias')
    expect(railLabel(1)).toBe('Apoie a Salinha · fecha hoje')
  })

  it('só aparece com a campanha aberta e abre a janela', async () => {
    await render(<ApoioRailButton />)
    expect(screen.queryByRole('button', { name: /Apoie a Salinha/ })).toBeNull()
    useApoioStore.setState({ view: { ...view, ends_at: new Date(Date.now() + 3 * 86400000 - 1000).toISOString() } })
    await screen.rerender(<ApoioRailButton />)
    await fireEvent.press(screen.getByRole('button', { name: 'Apoie a Salinha · fecha em 3 dias' }))
    expect(useApoioStore.getState().open).toBe(true)
  })

  it('voltou do app do banco: confere o Pix na hora', async () => {
    const listen = jest.spyOn(AppState, 'addEventListener')
    jest.mocked(fetchApoio).mockResolvedValue(view)
    jest.mocked(fetchDonation).mockResolvedValue({ ...charge, status: 'approved', position: 3 })
    useApoioStore.setState({ view, open: true, step: 'pix', charge })
    await render(<ApoioGate />)
    await act(async () => listen.mock.calls.forEach(([, onChange]) => onChange('active')))
    expect(await screen.findByText('Recebido, obrigado! Você está em 3º.')).toBeOnTheScreen()
  })

  it('a janela copia o código do Pix', async () => {
    jest.mocked(fetchApoio).mockResolvedValue(view)
    useApoioStore.setState({ view, open: true, step: 'pix', charge })
    await render(<ApoioGate />)
    await fireEvent.press(await screen.findByRole('button', { name: 'Copiar código' }))
    expect(Clipboard.setStringAsync).toHaveBeenCalledWith('00020126580014br.gov.bcb.pix')
    expect(await screen.findByRole('button', { name: 'Código copiado' })).toBeOnTheScreen()
  })
})
