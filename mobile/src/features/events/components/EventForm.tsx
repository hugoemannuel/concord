import { useState } from 'react'
import { StyleSheet, Text } from 'react-native'
import { colors, fontSize } from '../../../shared/theme/tokens'
import { Banner } from '../../../shared/ui/Banner'
import { Button } from '../../../shared/ui/Button'
import { DateTimeField } from '../../../shared/ui/DateFields'
import { Input } from '../../../shared/ui/Input'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import type { ServerEvent } from '../api/events'
import { emptyForm, formFromEvent, MAX_DESCRIPTION, MAX_TITLE, type EventFormValues } from '../lib/eventForm'
import { saveEvent } from '../lib/eventSave'
import { isRunning } from '../lib/running'
import { useEventsStore } from '../store/eventsStore'
import { BannerField, DurationField, GameField, RecurrenceFields, ReminderPicker } from './EventFormFields'

interface EventFormProps {
  serverId: string
  /** Sem ele, evento novo. */
  event?: ServerEvent
  onClose: () => void
  onSaved: (event: ServerEvent) => void
}

/** Criar ou editar um evento. Salvar manda o pedido e avisa quem abriu com o evento salvo. */
export function EventForm({ serverId, event, onClose, onSaved }: EventFormProps) {
  const [values, setValues] = useState<EventFormValues>(() => (event ? formFromEvent(event) : emptyForm()))
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  // Com o evento em andamento só título, descrição e banner mudam (o servidor confere de novo).
  const running = event ? isRunning(event) : false
  const patch = (change: Partial<EventFormValues>): void => setValues((v) => ({ ...v, ...change }))
  const submit = async (): Promise<void> => {
    setError(null)
    setSaving(true)
    const { create, update } = useEventsStore.getState()
    const result = await saveEvent(serverId, event, values, { create, update })
    if (result.ok) return onSaved(result.event)
    setError(result.error)
    setSaving(false)
  }
  const field = { values, onChange: patch, disabled: running }
  return (
    <ModalSheet title={event ? 'Editar evento' : 'Novo evento'} onClose={saving ? undefined : onClose}>
      {running ? <Text style={styles.running}>O evento está em andamento: só dá para mudar título, descrição e banner.</Text> : null}
      <BannerField serverId={serverId} bannerId={values.bannerId} onChange={(bannerId) => patch({ bannerId })} onError={setError} />
      <Input label="Título" value={values.title} maxLength={MAX_TITLE} onChangeText={(title) => patch({ title })} />
      <Input label="Descrição (opcional)" value={values.description} maxLength={MAX_DESCRIPTION} multiline style={styles.multiline} onChangeText={(description) => patch({ description })} />
      <DateTimeField label="Quando começa" value={values.startsAt} onChange={(startsAt) => patch({ startsAt })} disabled={running} />
      <DurationField {...field} />
      <GameField {...field} />
      <RecurrenceFields {...field} />
      <ReminderPicker {...field} />
      {/* Perto do botão: no celular o topo do formulário já saiu da tela. */}
      {error ? <Banner message={error} /> : null}
      <Button title="Salvar evento" variant="contrast" loading={saving} onPress={() => void submit()} />
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  running: { color: colors.textMuted, fontSize: fontSize.sm },
  multiline: { minHeight: 96, textAlignVertical: 'top', paddingVertical: 12 }
})
