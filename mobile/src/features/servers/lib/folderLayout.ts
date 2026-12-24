// Cópia do desktop (createFolderInLayout em components/ServerFolderModal.tsx): mantenha os dois iguais.
import { normalizeFolderName, removeServerFromLayout, type RailLayoutItem } from './serverRailLayout'

/** A pasta nova entra no lugar do primeiro servidor escolhido. */
export function createFolderInLayout(items: readonly RailLayoutItem[], folderId: string, name: string, selectedIds: string[]): RailLayoutItem[] {
  if (selectedIds.length === 0) return [...items]
  const anchorId = selectedIds[0]
  let cleaned = [...items]
  for (const id of selectedIds.slice(1)) cleaned = removeServerFromLayout(cleaned, id)
  const folder: RailLayoutItem = { kind: 'folder', id: folderId, name: normalizeFolderName(name), server_ids: selectedIds }
  const at = cleaned.findIndex((i) => i.kind === 'server' && i.server_id === anchorId)
  if (at < 0) return [...removeServerFromLayout(cleaned, anchorId), folder]
  return cleaned.map((item, i) => (i === at ? folder : item))
}
