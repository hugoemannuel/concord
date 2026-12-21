// Cópia adaptada do desktop (frontend/src/renderer/src/features/friends/lib/groupPicker.ts): mantenha as regras iguais.

import { searchableName, type Nicknames } from '../../personalNotes/lib/friendNames'

/** Limite da DM em grupo, contando você (backend: conversation.MaxGroupMembers). */
export const MAX_GROUP_MEMBERS = 25

interface PickableFriend {
  id: string
  username: string
  display_name: string
}

const plain = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()

/** Amigos que ainda podem entrar: fora do grupo e batendo com a busca (usuário, nome ou o apelido que dei). */
export function filterAvailableFriends<T extends PickableFriend>(friends: T[], existingIds: string[], query: string, nicknames?: Nicknames): T[] {
  const q = plain(query.trim())
  return friends.filter((f) => !existingIds.includes(f.id)).filter((f) => !q || plain(searchableName(f, nicknames)).includes(q))
}

/** Vagas que sobram (até MAX_GROUP_MEMBERS pessoas, contando você). */
export const freeSlots = (existingCount: number, selectedCount: number): number => MAX_GROUP_MEMBERS - Math.max(existingCount, 1) - selectedCount

/** Marca/desmarca um amigo; sem vaga, não marca mais ninguém. */
export const toggleSelected = (cur: string[], id: string, slots: number): string[] =>
  cur.includes(id) ? cur.filter((x) => x !== id) : slots > 0 ? [...cur, id] : cur

export const slotsHint = (slots: number): string =>
  slots > 0 ? `Você pode adicionar mais ${slots} ${slots === 1 ? 'amigo' : 'amigos'}.` : 'Este grupo já está cheio.'

export const groupSubmitLabel = (groupId: string | undefined, selectedCount: number): string =>
  groupId ? 'Adicionar' : selectedCount > 1 ? 'Criar grupo' : 'Criar DM'
