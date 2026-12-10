/** O primeiro anúncio da lista (na ordem) que ainda não foi visto, ou null. */
export function nextAnnouncement<T extends { id: string }>(list: readonly T[], seen: readonly string[]): T | null {
  return list.find((a) => !seen.includes(a.id)) ?? null
}
