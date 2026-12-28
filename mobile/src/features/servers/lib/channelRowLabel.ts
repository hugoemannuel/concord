import type { Channel } from '../api/channels'
import { capacityTitle, voiceCapacity } from './voiceCapacity'

/** O que o leitor de tela diz da linha do canal: nome, se é 18+, lotação, sala trancada e se está silenciado. */
export function channelRowLabel(channel: Channel, people: number, muted: boolean, locked = false): string {
  const parts = [channel.name]
  if (channel.age_restricted) parts.push('canal para maiores de 18 anos')
  if (channel.type === 'voice' && channel.user_limit) {
    parts.push(capacityTitle(people, channel.user_limit))
    if (voiceCapacity(people, channel.user_limit).full) parts.push('cheio')
  }
  if (locked) parts.push('sala trancada')
  if (muted) parts.push('silenciado')
  return parts.join(', ')
}
