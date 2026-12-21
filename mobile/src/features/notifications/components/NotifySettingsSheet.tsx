import { useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { showToast } from '../../../shared/store/toastStore'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import { SwitchRow } from '../../../shared/ui/SwitchRow'
import { useNow } from '../../disappearing/hooks/useNow'
import { DEFAULT_NOTIFY_SETTINGS, isMutedNow, MUTE_DURATIONS, muteUntil, type NotificationLevel, type NotifySettings } from '../lib/notificationMute'
import { saveNotifySettings } from '../lib/notifySave'
import { useNotifySettingsStore, type NotifyModalTarget } from '../store/notifySettingsStore'

const LEVELS: { value: NotificationLevel; label: string }[] = [
  { value: 'all', label: 'Todas as mensagens' },
  { value: 'mentions', label: 'Só @menções' },
  { value: 'nothing', label: 'Nada' }
]

const pad = (n: number): string => String(n).padStart(2, '0')

/** Quando o mute acaba, em texto curto (igual ao desktop: "até 14:30", "até 05/12/2026 14:30" ou "até reativar"). */
export function muteLabel(s: NotifySettings, now: Date = new Date()): string {
  if (!s.muted_until) return 'Silenciado até você reativar.'
  const until = new Date(s.muted_until)
  const time = `${pad(until.getHours())}:${pad(until.getMinutes())}`
  const sameDay = until.toDateString() === now.toDateString()
  const day = `${pad(until.getDate())}/${pad(until.getMonth() + 1)}/${until.getFullYear()}`
  return `Silenciado até ${sameDay ? time : `${day} ${time}`}.`
}

function Chip({ label, disabled, onPress }: { label: string; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.chip, pressed && styles.chipPressed, disabled && styles.off]}>
      <Text style={styles.chipText}>{label}</Text>
    </Pressable>
  )
}

type Scope = 'server' | 'channel' | 'topic'

/** O que muda no texto conforme o alvo. "Todas as mensagens" herda do de cima: no tópico, do canal dele. */
const COPY: Record<Scope, { mute: string; inherits: string | null }> = {
  server: { mute: 'Silenciar servidor', inherits: null },
  channel: { mute: 'Silenciar canal', inherits: '"Todas as mensagens" usa a opção do servidor.' },
  topic: { mute: 'Silenciar tópico', inherits: '"Todas as mensagens" usa a opção do canal.' }
}

const scopeOf = (target: NotifyModalTarget): Scope => (target.kind === 'topic' ? 'topic' : target.channelId ? 'channel' : 'server')

interface SectionProps {
  current: NotifySettings
  scope: Scope
  saving: boolean
  save: (next: NotifySettings) => void
}

function MuteSection({ current, scope, saving, save }: SectionProps) {
  const muted = isMutedNow(current, useNow(30_000))
  return (
    <View style={styles.section}>
      <Text style={styles.heading}>{COPY[scope].mute}</Text>
      {muted ? (
        <View style={styles.mutedBox}>
          <Text style={styles.mutedText}>{muteLabel(current)}</Text>
          <Chip label="Reativar" disabled={saving} onPress={() => save({ ...current, muted: false, muted_until: null })} />
        </View>
      ) : (
        <View style={styles.chips}>
          {MUTE_DURATIONS.map((d) => (
            <Chip key={d.label} label={d.label} disabled={saving} onPress={() => save({ ...current, muted: true, muted_until: muteUntil(d.ms) })} />
          ))}
        </View>
      )}
      <Text style={styles.hint}>Silenciado, não avisa nem conta como não lido; só uma @menção direta a você aparece como selo.</Text>
    </View>
  )
}

function LevelSection({ current, scope, saving, save }: SectionProps) {
  const { inherits } = COPY[scope]
  return (
    <View style={styles.section}>
      <Text style={styles.heading}>Avisos</Text>
      <View accessibilityRole="radiogroup">
        {LEVELS.map((l) => {
          const checked = current.level === l.value
          return (
            <Pressable key={l.value} accessibilityRole="radio" accessibilityState={{ checked, disabled: saving }} disabled={saving} onPress={() => save({ ...current, level: l.value })} style={({ pressed }) => [styles.radioRow, pressed && styles.chipPressed]}>
              <View style={[styles.radio, checked && styles.radioOn]}>{checked ? <View style={styles.radioDot} /> : null}</View>
              <Text style={styles.radioText}>{l.label}</Text>
            </Pressable>
          )
        })}
      </View>
      {inherits ? <Text style={styles.hint}>{inherits}</Text> : null}
    </View>
  )
}

function Form({ target }: { target: NotifyModalTarget }) {
  const { serverId, channelId } = target
  const stored = useNotifySettingsStore((s) => (channelId ? s.channels[channelId] : s.servers[serverId]))
  const saveServer = useNotifySettingsStore((s) => s.saveServer)
  const saveChannel = useNotifySettingsStore((s) => s.saveChannel)
  const [saving, setSaving] = useState(false)
  const current = stored ?? DEFAULT_NOTIFY_SETTINGS
  const scope = scopeOf(target)
  const save = (next: NotifySettings): void => {
    setSaving(true)
    void saveNotifySettings({ saveServer, saveChannel, error: (text) => showToast(text, 'error') }, serverId, channelId, next).finally(() => setSaving(false))
  }
  const props = { current, scope, saving, save }
  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.form}>
      <MuteSection {...props} />
      <LevelSection {...props} />
      {scope === 'server' ? (
        <>
          <SwitchRow title="Ignorar @all e @here" description="Menções em massa não avisam nem viram selo." value={current.suppress_everyone} onChange={(v) => save({ ...current, suppress_everyone: v })} />
          <SwitchRow title="Ignorar menções de cargo" value={Boolean(current.suppress_roles)} onChange={(v) => save({ ...current, suppress_roles: v })} />
        </>
      ) : null}
    </ScrollView>
  )
}

/** Silenciar e nível de aviso de um servidor ou canal (aberto pelo sino do canal, do servidor ou das Configurações). */
export function NotifySettingsSheet() {
  const target = useNotifySettingsStore((s) => s.modal)
  const close = useNotifySettingsStore((s) => s.closeModal)
  if (!target) return null
  return (
    <ModalSheet title={`Notificações — ${target.channelId && !target.kind ? '#' : ''}${target.name}`} onClose={close}>
      <Form key={target.channelId ?? target.serverId} target={target} />
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  scroll: { maxHeight: 560 },
  form: { gap: spacing.xl, paddingBottom: spacing.md },
  section: { gap: spacing.sm },
  heading: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '700' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: { minHeight: 40, justifyContent: 'center', paddingHorizontal: spacing.md, borderRadius: radius.md, backgroundColor: 'rgba(255,255,255,0.1)' },
  chipPressed: { backgroundColor: 'rgba(255,255,255,0.2)' },
  chipText: { color: colors.textNormal, fontSize: fontSize.sm, fontWeight: '500' },
  off: { opacity: 0.5 },
  mutedBox: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md, padding: spacing.md, borderRadius: radius.lg, backgroundColor: 'rgba(255,255,255,0.05)' },
  mutedText: { flex: 1, color: colors.textSecondary, fontSize: fontSize.sm },
  hint: { color: colors.textFaint, fontSize: fontSize.xs },
  radioRow: { minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.sm, borderRadius: radius.md },
  radio: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: colors.interactiveMuted, alignItems: 'center', justifyContent: 'center' },
  radioOn: { borderColor: colors.brand },
  radioDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.brand },
  radioText: { color: colors.textNormal, fontSize: fontSize.sm }
})
