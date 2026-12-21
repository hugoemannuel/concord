import type { WelcomeChannel } from '../components/WelcomeCard'

/** Os canais sugeridos, na ordem do dono; os que a pessoa não vê ficam de fora. */
export function pickChannels(channels: WelcomeChannel[], ids: string[]): WelcomeChannel[] {
  return ids.flatMap((id) => channels.filter((c) => c.id === id))
}
