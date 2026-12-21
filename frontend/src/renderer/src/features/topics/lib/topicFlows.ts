// O que cada ação do tópico faz. Sem React: quem chama passa a API e as telas.
import type { Message } from '../../chat/api/messages'
import type { NewTopic, Topic, TopicChange } from '../api/topics'
import type { TopicDialog } from '../store/topicDialogStore'
import type { TopicMenuAction } from './topicMenu'
import { topicPath } from './topicRoute'
import { topicErrorText } from './topicRules'

export interface TopicFlowDeps {
  api: {
    create: (channelId: string, input: NewTopic) => Promise<Topic>
    update: (id: string, change: TopicChange) => Promise<Topic>
    follow: (id: string) => Promise<Topic>
    leave: (id: string) => Promise<Topic>
  }
  receive: (topic: Topic) => void
  dialog: (dialog: TopicDialog) => void
  notifications: (topic: Topic) => void
  goToSource: (topic: Topic) => void
  error: (message: string) => void
}

type Requested = 'close' | 'reopen' | 'pin' | 'unpin' | 'follow' | 'leave'

const REQUESTS: Record<Requested, (d: TopicFlowDeps, id: string) => Promise<Topic>> = {
  close: (d, id) => d.api.update(id, { closed: true }),
  reopen: (d, id) => d.api.update(id, { closed: false }),
  pin: (d, id) => d.api.update(id, { pinned: true }),
  unpin: (d, id) => d.api.update(id, { pinned: false }),
  follow: (d, id) => d.api.follow(id),
  leave: (d, id) => d.api.leave(id)
}

const isRequest = (action: TopicMenuAction): action is Requested => action in REQUESTS

/** Roda o item do menu: grava na hora ou abre o diálogo dele. */
export async function runTopicAction(
  action: TopicMenuAction,
  topic: Topic,
  deps: TopicFlowDeps
): Promise<void> {
  if (action === 'notifications') return deps.notifications(topic)
  if (action === 'source') return deps.goToSource(topic)
  if (!isRequest(action)) return deps.dialog({ kind: action, topic })
  try {
    deps.receive(await REQUESTS[action](deps, topic.id))
  } catch (err) {
    deps.error(topicErrorText(err, 'Não foi possível mudar o tópico.'))
  }
}

/** Cria o tópico; se a mensagem já tinha um (409), devolve o que existe. */
export async function openOrCreateTopic(
  channelId: string,
  input: NewTopic,
  deps: Pick<TopicFlowDeps, 'api' | 'receive'>
): Promise<Topic> {
  const topic = await deps.api.create(channelId, input).catch((err: unknown) => {
    const { code, body } = err as { code?: string; body?: { topic?: Topic } }
    if (code === 'topic_exists' && body?.topic) return body.topic
    throw err
  })
  deps.receive(topic)
  return topic
}

/** O item de tópico da mensagem: abre o que ela já tem ou o formulário para criar. */
export function openMessageTopic(
  message: Message,
  serverId: string | undefined,
  on: { navigate: (path: string) => void; dialog: (dialog: TopicDialog) => void }
): void {
  const channelId = message.channel_id
  if (!serverId || !channelId) return
  if (!message.topic) return on.dialog({ kind: 'create', channelId, source: message })
  on.navigate(topicPath({ server_id: serverId, parent_id: channelId, id: message.topic.id }))
}
