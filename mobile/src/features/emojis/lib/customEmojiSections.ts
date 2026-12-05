// Emojis personalizados no seletor do app (paridade com frontend/.../emojis/lib/pickerSections.ts).

export interface PickerEmoji {
  id: string
  name: string
  server_id: string
}

export interface EmojiGroup<E extends PickerEmoji = PickerEmoji> {
  server_id: string
  server_name: string
  emojis: E[]
}

export interface EmojiSection<E extends PickerEmoji = PickerEmoji> {
  serverId: string
  serverName: string
  emojis: E[]
}

const plain = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()

/** Uma seção por servidor com emoji (o atual primeiro), filtrada pela busca. */
export function customEmojiSections<E extends PickerEmoji>(groups: EmojiGroup<E>[], currentServerId: string | null | undefined, search: string): EmojiSection<E>[] {
  const q = plain(search.trim().replace(/:/g, ''))
  const ordered = [...groups.filter((g) => g.server_id === currentServerId), ...groups.filter((g) => g.server_id !== currentServerId)]
  return ordered
    .map((g) => ({ serverId: g.server_id, serverName: g.server_name, emojis: q ? g.emojis.filter((x) => plain(x.name).includes(q)) : g.emojis }))
    .filter((s) => s.emojis.length > 0)
}

/** No texto o emoji vai como <:nome:id>; na reação, como <:id> (docs/adr/0028). */
export const messageToken = (emoji: { id: string; name: string }): string => `<:${emoji.name}:${emoji.id}>`
export const reactionToken = (id: string): string => `<:${id}>`
