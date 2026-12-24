/** O canal aberto na tela ("/servers/<id>/channels/<canal>…"), ou null. */
export function channelIdFromPath(pathname: string): string | null {
  return /^\/servers\/[^/]+\/channels\/([^/]+)/.exec(pathname)?.[1] ?? null
}
