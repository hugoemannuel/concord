import type { Ionicons } from '@expo/vector-icons'
import { SheetOption } from '../../chat/components/ChannelOptionsSheet'
import type { TopicAction, TopicActionItem } from '../lib/topicActions'

const ICONS: Record<TopicAction, keyof typeof Ionicons.glyphMap> = {
  follow: 'eye-outline',
  leave: 'exit-outline',
  members: 'people-outline',
  source: 'arrow-up-outline',
  rename: 'pencil-outline',
  tags: 'pricetag-outline',
  archive: 'time-outline',
  close: 'archive-outline',
  reopen: 'arrow-undo-outline',
  pin: 'pin-outline',
  unpin: 'pin',
  delete: 'trash-outline'
}

/** As opções do tópico, embaixo das do chat (fixadas e notificações) em "Mais opções". */
export function TopicOptions({ items, onAction }: { items: TopicActionItem[]; onAction: (action: TopicAction) => void }) {
  return items.map(({ action, label, danger }) => <SheetOption key={action} icon={ICONS[action]} label={label} danger={danger} onPress={() => onAction(action)} />)
}
