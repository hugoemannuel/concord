import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { ApiError } from '../../../shared/api/client'
import { useToastStore } from '../../../shared/store/toastStore'
import { createTopic, editTopic } from '../api/topics'
import { topicFixture } from '../lib/topicFixture'
import { useTopicsStore } from '../store/topicsStore'
import { CreateTopicSheet, RenameTopicSheet } from './TopicFormSheet'

const mockPush = jest.fn()
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../api/topics', () => ({ createTopic: jest.fn(), editTopic: jest.fn() }))

const source = { id: 'm1', author_id: 'bia', content: 'bora raid?', created_at: '' }
const openedTopic = () => mockPush.mock.calls[0][0].params.topicId

beforeEach(() => {
  jest.clearAllMocks()
  useToastStore.setState({ current: null })
  useTopicsStore.getState().reset()
})

describe('CreateTopicSheet', () => {
  it('do zero: pede o nome, manda o prazo e abre o tópico criado', async () => {
    jest.mocked(createTopic).mockResolvedValue(topicFixture({ joined: true }))
    const onClose = jest.fn()
    await render(<CreateTopicSheet channelId="c1" onClose={onClose} />)
    expect(screen.getByRole('button', { name: 'Criar tópico' })).toBeDisabled()
    await fireEvent.changeText(screen.getByLabelText('Nome do tópico'), '  Raid ')
    await fireEvent.press(screen.getByRole('radio', { name: '3 dias' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Criar tópico' }))
    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(createTopic).toHaveBeenCalledWith('c1', { name: 'Raid', auto_archive_minutes: 4320 })
    expect(openedTopic()).toBe('t1')
  })

  it('da mensagem: o nome vem sugerido; se ela já tem tópico, abre o que existe', async () => {
    jest.mocked(createTopic).mockRejectedValue(new ApiError(409, 'x', 'topic_exists', { topic: topicFixture({ id: 'ja-existe' }) }))
    await render(<CreateTopicSheet channelId="c1" source={source} onClose={jest.fn()} />)
    expect(screen.getByLabelText('Nome do tópico').props.value).toBe('bora raid?')
    await fireEvent.press(screen.getByRole('button', { name: 'Criar tópico' }))
    await waitFor(() => expect(mockPush).toHaveBeenCalled())
    expect(createTopic).toHaveBeenCalledWith('c1', { name: 'bora raid?', auto_archive_minutes: 1440, source_message_id: 'm1' })
    expect(openedTopic()).toBe('ja-existe')
  })

  it('erro do servidor vira aviso e a folha continua aberta', async () => {
    jest.mocked(createTopic).mockRejectedValue(new ApiError(403, 'x', 'missing_permission'))
    const onClose = jest.fn()
    await render(<CreateTopicSheet channelId="c1" source={source} onClose={onClose} />)
    await fireEvent.press(screen.getByRole('button', { name: 'Criar tópico' }))
    await waitFor(() => expect(useToastStore.getState().current?.text).toBe('Você não tem permissão para isso.'))
    expect(onClose).not.toHaveBeenCalled()
    expect(mockPush).not.toHaveBeenCalled()
  })
})

describe('RenameTopicSheet', () => {
  it('salva o nome novo', async () => {
    jest.mocked(editTopic).mockResolvedValue(topicFixture({ name: 'Domingo' }))
    const onClose = jest.fn()
    await render(<RenameTopicSheet topic={topicFixture()} onClose={onClose} />)
    await fireEvent.changeText(screen.getByLabelText('Nome do tópico'), 'Domingo')
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }))
    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(editTopic).toHaveBeenCalledWith('t1', { name: 'Domingo' })
    expect(useTopicsStore.getState().byId.t1.name).toBe('Domingo')
  })

  it('num post, o nome é o título', async () => {
    await render(<RenameTopicSheet topic={topicFixture()} isPost onClose={jest.fn()} />)
    expect(screen.getByText('Renomear post')).toBeOnTheScreen()
    expect(screen.getByLabelText('Título').props.value).toBe('Raid de sábado')
  })
})
