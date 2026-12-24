import { request } from '../../../shared/api/client'

/**
 * Manda o texto que um plugin pediu e a pessoa confirmou. Direto na rota, sem o
 * sendChannelMessage do chat: um plugin não usa "/tts" nem marca cargos.
 */
export function sendPluginMessage(channelId: string, content: string): Promise<{ id: string }> {
  return request<{ id: string }>(`/channels/${channelId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ content })
  })
}
