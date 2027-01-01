import * as Clipboard from 'expo-clipboard'
import { useEffect, useState, type ReactNode } from 'react'
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { usePullToRefresh } from '../../../shared/hooks/usePullToRefresh'
import { showToast } from '../../../shared/store/toastStore'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { Banner } from '../../../shared/ui/Banner'
import { Button } from '../../../shared/ui/Button'
import { IconButton } from '../../../shared/ui/IconButton'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import { FavoritesPanel } from '../../messageFavorites/components/FavoritesPanel'
import { asReminder } from '../../messageFavorites/lib/favoriteList'
import { seeReminders, seeScheduled, type MessageReminder, type ScheduledMessage } from '../api/agenda'
import { useReminderActions, useScheduledActions } from '../hooks/useAgendaActions'
import { unseenFailures, unseenReminders } from '../lib/agendaAlerts'
import { MAX_REMIND_DAYS, MAX_SCHEDULE_DAYS, remindTimes, scheduleTimes } from '../lib/quickTimes'
import { useAgendaStore } from '../store/agendaStore'
import { ReminderCard, ScheduledCard } from './AgendaCards'
import { WhenSheet } from './WhenSheet'

/** Carregando, erro, vazio ou a lista. */
function ListStates({ count, empty, children }: { count: number; empty: string; children: ReactNode }) {
  const loaded = useAgendaStore((s) => s.loaded)
  const failed = useAgendaStore((s) => s.failed)
  if (count > 0) return <>{children}</>
  if (failed) {
    return (
      <View style={styles.centered}>
        <Banner message="Não foi possível carregar a lista." />
        <Button title="Tentar de novo" variant="secondary" onPress={() => void useAgendaStore.getState().load()} />
      </View>
    )
  }
  if (!loaded) return <ActivityIndicator accessibilityLabel="Carregando" color={colors.textMuted} />
  return <Text style={styles.empty}>{empty}</Text>
}

function Reminders({ onOpen }: { onOpen: (reminder: MessageReminder) => void }) {
  const reminders = useAgendaStore((s) => s.reminders)
  const unseen = unseenReminders(reminders).length
  const [moving, setMoving] = useState<MessageReminder | null>(null)
  const { busy, move, remove } = useReminderActions()
  useEffect(() => {
    if (unseen === 0) return
    seeReminders()
      .then(() => useAgendaStore.getState().loadReminders())
      .catch(() => undefined)
  }, [unseen])

  const pick = async (id: string, at: Date): Promise<void> => {
    if (await move(id, at)) setMoving(null)
  }
  return (
    <ListStates count={reminders.length} empty="Nenhum lembrete marcado. Segure uma mensagem e escolha Me lembrar.">
      {reminders.map((r) => (
        <ReminderCard key={r.id} reminder={r} now={new Date()} onOpen={() => onOpen(r)} onMove={() => setMoving(r)} onRemove={() => void remove(r.id)} />
      ))}
      <Text style={styles.note}>Só você vê os seus lembretes. Os que já avisaram somem depois de 30 dias.</Text>
      {moving ? (
        <WhenSheet
          title="Mudar lembrete"
          times={remindTimes}
          maxDays={MAX_REMIND_DAYS}
          confirmLabel="Me lembrar"
          busy={busy}
          onPick={(at) => void pick(moving.id, at)}
          onClose={() => setMoving(null)}
        />
      ) : null}
    </ListStates>
  )
}

function EditSheet({ item, busy, onSave, onClose }: { item: ScheduledMessage; busy: boolean; onSave: (text: string) => void; onClose: () => void }) {
  const [text, setText] = useState(item.content)
  return (
    <ModalSheet title="Editar mensagem agendada" onClose={busy ? undefined : onClose}>
      <TextInput accessibilityLabel="Texto da mensagem" value={text} onChangeText={setText} multiline autoFocus maxLength={4000} style={styles.editor} />
      <Button title="Salvar" loading={busy} disabled={!text.trim() || text === item.content} onPress={() => onSave(text)} />
    </ModalSheet>
  )
}

function Scheduled() {
  const items = useAgendaStore((s) => s.scheduled)
  const unseen = unseenFailures(items).length
  const [dialog, setDialog] = useState<{ kind: 'time' | 'edit'; item: ScheduledMessage } | null>(null)
  const actions = useScheduledActions()
  useEffect(() => {
    if (unseen === 0) return
    seeScheduled()
      .then(() => useAgendaStore.getState().loadScheduled())
      .catch(() => undefined)
  }, [unseen])

  const close = (): void => setDialog(null)
  const closeIf = (ok: boolean): void => {
    if (ok) close()
  }
  const copy = (text: string): void => void Clipboard.setStringAsync(text).then(() => showToast('Texto copiado.'))
  return (
    <ListStates count={items.length} empty='Nenhuma mensagem agendada. Escreva no chat, toque no "+" e escolha Enviar depois.'>
      {items.map((item) => (
        <ScheduledCard
          key={item.id}
          item={item}
          now={new Date()}
          busy={actions.busy}
          onReschedule={() => setDialog({ kind: 'time', item })}
          onSendNow={() => void actions.sendNow(item.id)}
          onEdit={() => setDialog({ kind: 'edit', item })}
          onCopy={() => copy(item.content)}
          onRemove={() => void actions.remove(item.id)}
        />
      ))}
      <Text style={styles.note}>Só você vê as suas mensagens agendadas. As que não saíram somem depois de 30 dias.</Text>
      {dialog?.kind === 'time' ? (
        <WhenSheet
          title="Quando enviar"
          times={scheduleTimes}
          maxDays={MAX_SCHEDULE_DAYS}
          confirmLabel="Agendar"
          busy={actions.busy}
          onPick={(at) => void actions.reschedule(dialog.item.id, at).then(closeIf)}
          onClose={close}
        />
      ) : null}
      {dialog?.kind === 'edit' ? <EditSheet item={dialog.item} busy={actions.busy} onSave={(t) => void actions.edit(dialog.item.id, t).then(closeIf)} onClose={close} /> : null}
    </ListStates>
  )
}

/** Lembretes ou agendadas, com puxar para atualizar. */
function AgendaLists({ children }: { children: ReactNode }) {
  const { loadReminders, loadScheduled } = useAgendaStore.getState()
  const refreshControl = usePullToRefresh(() => Promise.all([loadReminders(), loadScheduled()]))
  return (
    <ScrollView testID="agenda-lista" refreshControl={refreshControl} contentContainerStyle={styles.body}>
      {children}
    </ScrollView>
  )
}

export type AgendaTab = 'favoritas' | 'lembretes' | 'agendadas'

const TABS: { id: AgendaTab; label: string }[] = [
  { id: 'favoritas', label: 'Favoritas' },
  { id: 'lembretes', label: 'Lembretes' },
  { id: 'agendadas', label: 'Agendadas' }
]

interface AgendaScreenProps {
  initialTab: AgendaTab
  onBack: () => void
  /** Vai até a mensagem de um lembrete ou de uma favorita. */
  onOpenReminder: (reminder: MessageReminder) => void
}

/** O que a pessoa guardou para depois: favoritas, lembretes e agendadas. Abrir a aba já conta como ver os avisos dela. */
export function AgendaScreen({ initialTab, onBack, onOpenReminder }: AgendaScreenProps) {
  const [tab, setTab] = useState<AgendaTab>(initialTab)
  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <IconButton icon="arrow-back" label="Voltar" onPress={onBack} />
        <Text accessibilityRole="header" style={styles.title}>
          Favoritas
        </Text>
      </View>
      <View accessibilityRole="tablist" style={styles.tabs}>
        {TABS.map((t) => (
          <Pressable key={t.id} accessibilityRole="tab" accessibilityLabel={t.label} accessibilityState={{ selected: t.id === tab }} onPress={() => setTab(t.id)} style={[styles.tab, t.id === tab && styles.tabOn]}>
            <Text style={[styles.tabText, t.id === tab && styles.tabTextOn]}>{t.label}</Text>
          </Pressable>
        ))}
      </View>
      {tab === 'favoritas' ? (
        <FavoritesPanel onOpen={(favorite) => onOpenReminder(asReminder(favorite))} />
      ) : (
        <AgendaLists>{tab === 'lembretes' ? <Reminders onOpen={onOpenReminder} /> : <Scheduled />}</AgendaLists>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bgPrimary },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, padding: spacing.xs },
  title: { flex: 1, color: colors.textStrong, fontSize: fontSize.lg, fontWeight: '700' },
  tabs: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: colors.borderSubtle },
  tab: { flex: 1, minHeight: MIN_TOUCH, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 2, borderBottomColor: 'transparent' },
  tabOn: { borderBottomColor: colors.brand },
  tabText: { color: colors.textMuted, fontSize: fontSize.sm, fontWeight: '600' },
  tabTextOn: { color: colors.textStrong },
  body: { gap: spacing.sm, padding: spacing.md },
  centered: { alignItems: 'center', gap: spacing.md, padding: spacing.lg },
  empty: { color: colors.textMuted, fontSize: fontSize.sm, textAlign: 'center', padding: spacing.xl },
  note: { color: colors.textMuted, fontSize: fontSize.xs, textAlign: 'center', paddingTop: spacing.sm },
  editor: { minHeight: 120, maxHeight: 240, textAlignVertical: 'top', borderRadius: radius.md, backgroundColor: colors.bgInput, color: colors.textNormal, fontSize: fontSize.md, padding: spacing.md }
})
