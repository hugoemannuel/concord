import { fetchMyEmojis } from '../api/emojis'
import type { PickerEmoji } from '../lib/customEmoji'
import { createExpressionStore } from './expressionStore'

/** Os emojis personalizados de todos os meus servidores. */
export const useCustomEmojisStore = createExpressionStore<PickerEmoji>('emoji', async () =>
  (await fetchMyEmojis()).map((g) => ({ server: { id: g.server_id, name: g.server_name, icon_url: g.server_icon_url }, items: g.emojis }))
)
