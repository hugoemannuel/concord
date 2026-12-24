import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { showToast } from '../../../shared/store/toastStore'
import { spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { ConfirmSheet } from '../../../shared/ui/ConfirmSheet'
import type { EventAccess, ServerEvent } from '../api/events'
import { useEventsStore } from '../store/eventsStore'

/** Editar e cancelar, para quem o dono deixou. Cancelar pede confirmação. */
export function EventAdminActions({ event, access, onEdit }: { event: ServerEvent; access: EventAccess | undefined; onEdit: () => void }) {
  const [asking, setAsking] = useState(false)
  const cancel = async (): Promise<void> => {
    try {
      await useEventsStore.getState().cancel(event.server_id, event.id)
    } catch {
      showToast('Não foi possível cancelar o evento. Tente de novo.', 'error')
    }
  }
  return (
    <View style={styles.actions}>
      {access?.edit ? <Button title="Editar" variant="secondary" onPress={onEdit} /> : null}
      {access?.delete ? <Button title="Cancelar evento" variant="secondary" onPress={() => setAsking(true)} /> : null}
      {asking ? (
        <ConfirmSheet title="Cancelar evento" confirmLabel="Cancelar o evento" onConfirm={cancel} onClose={() => setAsking(false)}>
          Cancelar este evento para todos?
        </ConfirmSheet>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({ actions: { gap: spacing.sm } })
