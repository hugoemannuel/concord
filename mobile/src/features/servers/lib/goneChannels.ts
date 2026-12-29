type ChannelsByServer = Record<string, { id: string }[]>

/** Canal → servidor dele. */
export type GoneChannels = ReadonlyMap<string, string>

/**
 * Os canais que saíram da lista com o app aberto (apagados, ou que a pessoa deixou de ver), depois desta mudança.
 * Canal que a lista nunca teve não conta: ela pode só estar atrasada.
 */
export function trackGoneChannels(gone: GoneChannels, before: ChannelsByServer, now: ChannelsByServer): GoneChannels {
  const next = new Map(gone)
  for (const [serverId, channels] of Object.entries(now)) {
    if (channels === before[serverId]) continue
    before[serverId]?.forEach((c) => next.set(c.id, serverId))
    channels.forEach((c) => next.delete(c.id))
  }
  return next
}
