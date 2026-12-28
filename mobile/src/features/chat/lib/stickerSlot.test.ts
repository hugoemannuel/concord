import type { Message } from '../api/messages'
import { stickerUnavailable } from './stickerSlot'

const msg = (over: Partial<Message> = {}): Message => ({ id: 'm', author_id: 'a', content: '', created_at: '', ...over })

describe('stickerUnavailable', () => {
  it('figurinha apagada ou mensagem sem nada para mostrar', () => {
    expect(stickerUnavailable(msg({ sticker_id: 's1' }))).toBe(true)
    expect(stickerUnavailable(msg())).toBe(true)
  })

  it('com figurinha, com o nome da apagada ou com qualquer conteúdo não avisa', () => {
    const sticker = { id: 's1', server_id: 'sv', name: 'oi', content_type: 'image/png' }
    for (const over of [{ sticker, sticker_id: 's1' }, { deleted_sticker_name: 'gato' }, { content: 'oi' }, { gif_url: 'g' }, { poll: {} as never }, { embeds: [{}] as never }]) {
      expect(stickerUnavailable(msg(over))).toBe(false)
    }
  })
})
