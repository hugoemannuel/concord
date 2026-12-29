import { useState } from 'react'
import { Text } from 'react-native'
import { ApiError } from '../../../shared/api/client'
import { showToast } from '../../../shared/store/toastStore'
import { colors, fontSize } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { MenuItem, MenuList } from '../../../shared/ui/MenuItem'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import { useCallSessionStore } from '../../call/store/callSessionStore'
import { enqueueMusicQuery } from '../../music/api/music'
import { useListeningLinks } from '../hooks/useListeningLinks'
import type { ListeningActivity } from '../lib/friendActivity'
import { listeningQuery } from '../lib/listeningLinks'

/** "Ouvir também": abrir a faixa em outro serviço ou pôr na fila do Maestro da minha chamada. */
export function ListenAlsoSheet({ listening, onClose }: { listening: ListeningActivity; onClose: () => void }) {
  const { links, open } = useListeningLinks(listening)
  const [adding, setAdding] = useState(false)
  const serverId = useCallSessionStore((s) => (s.phase === 'active' && s.kind === 'channel' ? s.serverId : null))
  const enqueue = async (): Promise<void> => {
    if (!serverId) return
    setAdding(true)
    try {
      await enqueueMusicQuery(serverId, listeningQuery(listening))
      showToast('Adicionada à fila do Maestro.')
      onClose()
    } catch (err) {
      showToast(err instanceof ApiError && err.message ? err.message : 'Não deu para adicionar à fila.', 'error')
      setAdding(false)
    }
  }
  return (
    <ModalSheet title="Ouvir também" onClose={onClose}>
      <MenuList label="Ouvir também">
        {links.map((link) => (
          <MenuItem key={link.key} icon="open-outline" label={`Ouvir no ${link.label}`} onPress={() => void open(link)} />
        ))}
      </MenuList>
      <Button title="Adicionar à fila do Maestro" variant="secondary" disabled={!serverId} loading={adding} onPress={() => void enqueue()} />
      {serverId ? null : <Text style={{ color: colors.textMuted, fontSize: fontSize.sm }}>Entre numa call de servidor para usar o Maestro.</Text>}
    </ModalSheet>
  )
}
