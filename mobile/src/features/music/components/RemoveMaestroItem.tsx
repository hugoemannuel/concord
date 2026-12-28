import { useState } from 'react'
import { ConfirmSheet } from '../../../shared/ui/ConfirmSheet'
import { MenuItem, MenuList } from '../../../shared/ui/MenuItem'
import { useAuthStore } from '../../auth/store/authStore'
import { useServersStore } from '../../servers/store/serversStore'
import { disableMaestro } from '../api/music'
import { T18 } from '../lib/music'
import { musicFailed } from '../lib/musicFailed'

/** Tirar o Maestro do servidor, na folha dele: só para o dono, como no desktop. */
export function RemoveMaestroItem({ serverId, onDone }: { serverId: string; onDone: () => void }) {
  const [asking, setAsking] = useState(false)
  const meId = useAuthStore((s) => s.user?.id)
  const owner = useServersStore((s) => s.servers.find((x) => x.id === serverId)?.owner_id)
  if (!meId || owner !== meId) return null
  return (
    <MenuList>
      <MenuItem icon="trash-outline" label={T18.remove} tone="danger" onPress={() => setAsking(true)} />
      {asking ? (
        <ConfirmSheet title={T18.remove} confirmLabel="Remover" onConfirm={() => disableMaestro(serverId).catch(musicFailed)} onClose={onDone}>
          {T18.confirm}
        </ConfirmSheet>
      ) : null}
    </MenuList>
  )
}
