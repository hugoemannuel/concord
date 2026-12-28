/** Quem a busca do presente procura: usuário ou nome de exibição, sem acento nem maiúsculas. */
interface Person {
  username: string
  display_name: string
}

const plain = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()

export function filterFriends<T extends Person>(friends: T[], query: string): T[] {
  const q = plain(query.trim())
  return q ? friends.filter((f) => [f.username, f.display_name].some((name) => plain(name).includes(q))) : friends
}
