import { useState } from 'react'
import { MenuItem, MenuList } from '../../../../shared/ui/MenuItem'
import { ModalSheet } from '../../../../shared/ui/ModalSheet'
import type { Server } from '../../api/servers'
import { applyRailMove, railMoveEntries, type RailMoveEntry } from '../../lib/railMoveMenu'
import { moveTopLevelItem, ungroupFolder, type RailLayoutItem } from '../../lib/serverRailLayout'
import { useServerLayoutStore } from '../../store/serverLayoutStore'
import { ServerMenuSheet } from '../menu/ServerMenuSheet'
import { FolderSheet } from './FolderSheet'

export interface RailTarget {
  kind: 'server' | 'folder'
  id: string
  name: string
}

interface RailMenuProps {
  target: RailTarget
  /** O trilho como está na tela. */
  items: RailLayoutItem[]
  servers: Server[]
  onClose: () => void
}

const LOOK: Record<RailMoveEntry['kind'], { icon: 'folder-outline' | 'exit-outline' | 'chevron-up' | 'chevron-down'; label: string }> = {
  'new-folder': { icon: 'folder-outline', label: 'Criar pasta' },
  'to-folder': { icon: 'folder-outline', label: '' },
  'out-of-folder': { icon: 'exit-outline', label: 'Tirar da pasta' },
  up: { icon: 'chevron-up', label: 'Mover para cima' },
  down: { icon: 'chevron-down', label: 'Mover para baixo' }
}

const save = (items: RailLayoutItem[]): void => void useServerLayoutStore.getState().save(items)

function ServerItems({ target, items, onClose, onNewFolder }: Omit<RailMenuProps, 'servers'> & { onNewFolder: () => void }) {
  const pick = (entry: RailMoveEntry): void => {
    const next = applyRailMove(items, target.id, entry)
    if (!next) return onNewFolder()
    save(next)
    // Subir e descer deixam o menu aberto: dá para tocar várias vezes.
    if (entry.kind !== 'up' && entry.kind !== 'down') onClose()
  }
  return (
    <>
      {railMoveEntries(items, target.id).map((entry) => (
        <MenuItem key={entry.kind === 'to-folder' ? entry.folderId : entry.kind} icon={LOOK[entry.kind].icon} label={entry.kind === 'to-folder' ? `Mover para ${entry.name}` : LOOK[entry.kind].label} onPress={() => pick(entry)} />
      ))}
    </>
  )
}

function FolderItems({ target, items, onClose, onRename }: Omit<RailMenuProps, 'servers'> & { onRename: () => void }) {
  const at = items.findIndex((i) => i.kind === 'folder' && i.id === target.id)
  const ungroup = (): void => {
    save(ungroupFolder(items, target.id))
    onClose()
  }
  return (
    <>
      <MenuItem icon="pencil-outline" label="Editar pasta" onPress={onRename} />
      {at > 0 ? <MenuItem icon="chevron-up" label="Mover para cima" onPress={() => save(moveTopLevelItem(items, at, at - 1))} /> : null}
      {at >= 0 && at < items.length - 1 ? <MenuItem icon="chevron-down" label="Mover para baixo" onPress={() => save(moveTopLevelItem(items, at, at + 1))} /> : null}
      <MenuItem icon="trash-outline" label="Desfazer pasta" tone="danger" onPress={ungroup} />
    </>
  )
}

/** Segurar um servidor (o menu completo dele) ou uma pasta do trilho (mover, editar e desfazer). */
export function RailMenu({ target, items, servers, onClose }: RailMenuProps) {
  const [editing, setEditing] = useState(false)
  if (editing) return <FolderSheet target={target} items={items} servers={servers} onClose={onClose} />
  const server = target.kind === 'server' ? servers.find((s) => s.id === target.id) : undefined
  if (server) {
    return <ServerMenuSheet server={server} moveItems={<ServerItems target={target} items={items} onClose={onClose} onNewFolder={() => setEditing(true)} />} onClose={onClose} />
  }
  if (target.kind === 'server') return null
  return (
    <ModalSheet title={target.name} onClose={onClose}>
      <MenuList>
        <FolderItems target={target} items={items} onClose={onClose} onRename={() => setEditing(true)} />
      </MenuList>
    </ModalSheet>
  )
}
