import { fireEvent, render, screen } from '@testing-library/react-native'
import { useToastStore } from '../../../shared/store/toastStore'
import { fetchNotice, sendExplanation, type NoticeView } from '../api/notices'
import { explainError, noticeStatus } from '../lib/noticeText'
import { NoticeCard } from './NoticeCard'
import { NoticeEmbed } from './NoticeEmbed'

const mockRouter = { push: jest.fn() }
jest.mock('expo-router', () => ({ useRouter: () => mockRouter }))
jest.mock('../api/notices', () => ({ fetchNotice: jest.fn(), sendExplanation: jest.fn() }))

const SALINHA_BOT = '53414c49-4e48-4100-8000-000000000002'
const ID = '11111111-1111-4111-8111-111111111111'
const notice: NoticeView = {
  id: ID,
  rule: 'Discurso de ódio',
  items: ['avatar', 'digitando'],
  text: 'Troque a foto.',
  deadline: '2026-12-27T12:00:00Z',
  explanation: '',
  can_explain: true,
  closed: false
}

beforeEach(() => {
  jest.clearAllMocks()
  jest.mocked(fetchNotice).mockResolvedValue(notice)
})

describe('cartão do aviso', () => {
  it('Me explicar envia uma vez e mostra a explicação', async () => {
    jest.mocked(sendExplanation).mockResolvedValue({ ...notice, explanation: 'era meme', can_explain: false })
    await render(<NoticeCard id={ID} />)
    await fireEvent.press(await screen.findByRole('button', { name: 'Me explicar' }))
    await fireEvent.changeText(screen.getByLabelText('Sua explicação'), 'era meme')
    await fireEvent.press(screen.getByRole('button', { name: 'Enviar explicação' }))
    expect(sendExplanation).toHaveBeenCalledWith(ID, 'era meme')
    expect(await screen.findByText('era meme')).toBeOnTheScreen()
    expect(screen.getByText('Explicação enviada ao time.')).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Me explicar' })).toBeNull()
  })

  it('falha no envio avisa e mantém o texto', async () => {
    jest.mocked(sendExplanation).mockRejectedValue({ code: 'already_resolved' })
    await render(<NoticeCard id={ID} />)
    await fireEvent.press(await screen.findByRole('button', { name: 'Me explicar' }))
    await fireEvent.changeText(screen.getByLabelText('Sua explicação'), 'oi')
    await fireEvent.press(screen.getByRole('button', { name: 'Enviar explicação' }))
    expect(JSON.stringify(useToastStore.getState())).toContain('já finalizou')
    expect(screen.getByLabelText('Sua explicação').props.value).toBe('oi')
  })

  it('Ajustar perfil abre a edição do próprio perfil', async () => {
    await render(<NoticeCard id={ID} />)
    await fireEvent.press(await screen.findByRole('button', { name: 'Ajustar perfil' }))
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/configuracoes/[secao]', params: { secao: 'profiles' } })
  })

  it('na página, aviso de outra conta diz que não existe', async () => {
    jest.mocked(fetchNotice).mockRejectedValue(new Error('404'))
    await render(<NoticeCard id={ID} full />)
    expect(await screen.findByText(/não é para a sua conta/)).toBeOnTheScreen()
  })

  it('só o link mandado pelo bot vira cartão', async () => {
    const text = `Aviso https://x.io/aviso/${ID}`
    await render(<NoticeEmbed content={text} authorId="ana" />)
    expect(fetchNotice).not.toHaveBeenCalled()
    await render(<NoticeEmbed content={text} authorId={SALINHA_BOT} />)
    expect(await screen.findByText('Aviso do time da Salinha')).toBeOnTheScreen()
  })
})

it('situação e erros', () => {
  expect(noticeStatus({ ...notice, closed: true })).toContain('finalizou')
  expect(noticeStatus({ ...notice, can_explain: false })).toContain('mais novo')
  expect(noticeStatus(notice)).toContain('Responda até')
  expect(explainError({ code: 'already_answered' })).toContain('já enviou')
  expect(explainError(null)).toContain('Tente de novo')
})
