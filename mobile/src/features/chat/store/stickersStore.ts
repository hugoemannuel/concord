import { createExpressionStore } from '../../emojis/store/expressionStore'
import { fetchMyStickers, type ServerSticker } from '../api/stickers'

/** As figurinhas de todos os meus servidores. */
export const useStickersStore = createExpressionStore<ServerSticker>('sticker', async () =>
  (await fetchMyStickers()).map((g) => ({ server: { id: g.server_id, name: g.server_name, icon_url: g.server_icon_url }, items: g.stickers }))
)
