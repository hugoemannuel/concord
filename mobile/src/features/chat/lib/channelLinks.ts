// "#nome-do-canal" no texto: abre o canal, se ele existe no servidor e a pessoa o vê.

export interface LinkedChannel {
  id: string
  name: string
}

export interface ChannelPart {
  text: string
  channel?: LinkedChannel
}

/** Antes do "#" só começo, espaço ou abertura: "a#b" e o "#" de um link não são canal. */
const OPENS = /[\s([{"'“‘«]/
/** Depois do nome não pode continuar a palavra: "#geralzinho" não é o #geral. */
const CONTINUES = /[\p{L}\p{N}_-]/u

function channelAt(lower: string, start: number, channels: readonly LinkedChannel[]): LinkedChannel | undefined {
  let best: LinkedChannel | undefined
  for (const channel of channels) {
    const name = channel.name.toLowerCase()
    const next = lower[start + name.length]
    const fits = name !== '' && lower.startsWith(name, start) && !(next && CONTINUES.test(next))
    if (fits && name.length > (best?.name.length ?? 0)) best = channel
  }
  return best
}

/** Separa os "#canal" do texto; juntando os pedaços volta o texto. */
export function splitChannels(text: string, channels: readonly LinkedChannel[] | undefined): ChannelPart[] {
  if (!channels?.length || !text.includes('#')) return [{ text }]
  const lower = text.toLowerCase()
  const parts: ChannelPart[] = []
  let last = 0
  for (let at = text.indexOf('#'); at >= 0; at = text.indexOf('#', at + 1)) {
    if (at > 0 && !OPENS.test(text[at - 1])) continue
    const channel = channelAt(lower, at + 1, channels)
    if (!channel) continue
    const end = at + 1 + channel.name.length
    if (at > last) parts.push({ text: text.slice(last, at) })
    parts.push({ text: text.slice(at, end), channel })
    last = end
    at = end - 1
  }
  if (last < text.length) parts.push({ text: text.slice(last) })
  return parts.length ? parts : [{ text }]
}
