import { useEffect, useRef, useState } from 'react'
import { showToast } from '../../../../shared/store/toastStore'
import { Button } from '../../../../shared/ui/Button'
import { AskSheet } from '../../../team/components/kit/AskSheet'
import { Section } from '../../../team/components/kit/Blocks'
import { LoadPane, Notice } from '../../../team/components/kit/LoadPane'
import { ScrollPane } from '../../../team/components/kit/ScrollPane'
import { useLoad } from '../../../team/hooks/useLoad'
import { cancelAdminXpEvent, fetchAdminXpEvents } from '../../api/xpEventsAdmin'
import { xpEventKey, xpEventName } from '../../lib/xpEvents'
import { adminXpErrorMessage, type AdminXpEvent, type AdminXpOverview } from '../../lib/xpEventsAdmin'
import { useXpEventStore } from '../../store/xpEventStore'
import { EventCard } from './EventCard'
import { EventFormSheet } from './EventFormSheet'

function cancelText(ev: AdminXpEvent): string {
  if (ev.status === 'active') return 'O multiplicador volta ao normal na hora para quem está em chamada.'
  return ev.manual ? 'O evento sai da agenda e do banner de próximo evento.' : 'Este evento será cancelado e o sistema sorteará automaticamente outro no lugar.'
}

/** Encerrar o que está valendo ou tirar da agenda, com o nome do evento. */
function CancelSheet({ event, onDone, onClose }: { event: AdminXpEvent; onDone: () => void; onClose: () => void }) {
  const active = event.status === 'active'
  const cancel = async (): Promise<void> => {
    await cancelAdminXpEvent(event.id)
    showToast('Evento cancelado.')
    onDone()
  }
  return (
    <AskSheet
      title={active ? 'Encerrar evento agora?' : 'Cancelar evento agendado?'}
      subject={xpEventName(event)}
      text={cancelText(event)}
      submit={active ? 'Encerrar agora' : 'Cancelar evento'}
      onSubmit={cancel}
      errorText={adminXpErrorMessage}
      onClose={onClose}
    />
  )
}

interface EventsProps {
  data: AdminXpOverview
  onEdit: (event: AdminXpEvent) => void
  onCancel: (event: AdminXpEvent) => void
}

function Events({ data, onEdit, onCancel }: EventsProps) {
  const { active, next_holiday: holiday, upcoming, history } = data
  return (
    <>
      <Section title="Ativo agora">
        {active ? (
          <EventCard event={active}>{active.kind === 'feriado' ? null : <Button title="Encerrar agora" variant="danger" onPress={() => onCancel(active)} />}</EventCard>
        ) : (
          <Notice>Nenhum evento de XP ativo agora.</Notice>
        )}
      </Section>
      <Section title="Próximo feriado">{holiday ? <EventCard event={holiday} /> : <Notice>Nenhum evento futuro agendado.</Notice>}</Section>
      <Section title={`Próximos agendados (${upcoming.length})`}>
        {upcoming.length === 0 ? <Notice>Nenhum evento futuro agendado.</Notice> : null}
        {upcoming.map((ev) => (
          <EventCard key={ev.id} event={ev}>
            <Button title="Alterar data" variant="secondary" onPress={() => onEdit(ev)} />
            <Button title="Cancelar" variant="danger" onPress={() => onCancel(ev)} />
          </EventCard>
        ))}
      </Section>
      <Section title={`Histórico recente (${history.length})`}>
        {history.length === 0 ? <Notice>Nenhum evento no histórico.</Notice> : null}
        {history.map((ev) => (
          <EventCard key={ev.id} event={ev} />
        ))}
      </Section>
    </>
  )
}

/** Busca de novo quando o evento do app inteiro muda (começou, acabou ou outra pessoa do time mexeu). */
function useReloadOnLiveChange(reload: () => void): void {
  const live = useXpEventStore((s) => `${xpEventKey(s.active)}|${xpEventKey(s.next)}`)
  const seen = useRef(live)
  useEffect(() => {
    if (seen.current === live) return
    seen.current = live
    reload()
  }, [live, reload])
}

/** Aba Eventos de XP do painel do time: o que vale agora, a agenda e o histórico. */
export function XpEventsTab() {
  const { state, busy, reload } = useLoad(fetchAdminXpEvents, 'eventos-xp')
  const [form, setForm] = useState<{ editing: AdminXpEvent | null } | null>(null)
  const [cancelling, setCancelling] = useState<AdminXpEvent | null>(null)
  useReloadOnLiveChange(reload)
  return (
    <>
      <ScrollPane busy={busy} onReload={reload}>
        <LoadPane state={state} onRetry={reload} failedText="Não foi possível carregar os eventos de XP.">
          {(data) => (
            <>
              <Button title="Novo evento" onPress={() => setForm({ editing: null })} />
              <Events data={data} onEdit={(editing) => setForm({ editing })} onCancel={setCancelling} />
            </>
          )}
        </LoadPane>
      </ScrollPane>
      {form ? <EventFormSheet editing={form.editing} onSaved={reload} onClose={() => setForm(null)} /> : null}
      {cancelling ? <CancelSheet event={cancelling} onDone={reload} onClose={() => setCancelling(null)} /> : null}
    </>
  )
}
