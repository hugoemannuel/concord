/**
 * Nome e ícone que a animação mostra: o que veio com ela (servidor do rank
 * global, que pode não ser seu) vale mais que o da sua lista de servidores.
 */
export function levelUpIdentity(
  shown: { name?: string; iconUrl?: string | null },
  mine: { name: string; icon_url?: string | null } | undefined
): { name: string; iconUrl: string | undefined } {
  const iconUrl = shown.iconUrl === undefined ? mine?.icon_url : shown.iconUrl
  return { name: shown.name ?? mine?.name ?? 'Servidor', iconUrl: iconUrl ?? undefined }
}
