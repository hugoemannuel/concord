import { useEffect, useRef, type ComponentRef } from 'react'
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import { Button } from '../../../shared/ui/Button'
import { IconButton } from '../../../shared/ui/IconButton'
import { useCommandForm, type CommandFormControls } from '../hooks/useCommandForm'
import type { CommandForm } from '../store/commandFormStore'
import { OptionField } from './OptionField'
import { OptionPickerList } from './OptionPickerList'

const EMPTY = { text: '' }
const SHORT_SCREEN = 720

function Header({ form, onClose }: { form: CommandForm; onClose: () => void }) {
  const { bot, command } = form
  return (
    <View style={styles.header}>
      <Avatar name={bot.display_name} uri={bot.avatar_url} size={32} />
      <View style={styles.titles}>
        <Text accessibilityRole="header" numberOfLines={1} style={styles.title}>
          /{command.name} <Text style={styles.bot}>{bot.display_name}</Text>
        </Text>
        {command.description ? (
          <Text numberOfLines={2} style={styles.description}>
            {command.description}
          </Text>
        ) : null}
      </View>
      <IconButton icon="close" label="Cancelar comando" onPress={onClose} />
    </View>
  )
}

/** Um campo por opção. A lista de pessoas encolhe este espaço: o campo com o cursor rola para o topo e continua à vista. */
function Fields({ form, controls }: { form: CommandForm; controls: CommandFormControls }) {
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null)
  const tops = useRef<Record<string, number>>({})
  const { current, picker } = controls
  const listOpen = picker !== null
  useEffect(() => {
    if (!current) return
    // No próximo quadro, com a lista já aberta (ou fechada) e o espaço novo medido.
    const frame = requestAnimationFrame(() => scroll.current?.scrollTo({ y: tops.current[current.name] ?? 0, animated: true }))
    return () => cancelAnimationFrame(frame)
  }, [current, listOpen])
  return (
    <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" style={styles.fields} contentContainerStyle={styles.fieldsContent}>
      {controls.options.map((option) => (
        <View key={option.name} onLayout={(e) => (tops.current[option.name] = e.nativeEvent.layout.y)}>
          <OptionField option={option} value={form.draft[option.name] ?? EMPTY} error={form.errors[option.name]} controls={controls} />
        </View>
      ))}
    </ScrollView>
  )
}

/**
 * Preenchimento de um comando de bot, no lugar do campo de mensagem: um campo por opção. "Próximo" no teclado vai ao
 * que falta e, no fim, manda; o voltar do Android fecha.
 */
export function CommandFormCard({ room, serverId, form }: { room: string; serverId?: string; form: CommandForm }) {
  const controls = useCommandForm(room, serverId, form)
  // Tela baixa com a lista aberta: o botão volta quando a pessoa escolhe ou fecha o teclado.
  const cramped = useWindowDimensions().height < SHORT_SCREEN && controls.picker !== null
  return (
    <View style={styles.card}>
      <Header form={form} onClose={controls.close} />
      <OptionPickerList picker={controls.picker} onPick={controls.pick} />
      {controls.options.length > 0 ? <Fields form={form} controls={controls} /> : null}
      {form.error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {form.error}
        </Text>
      ) : null}
      {cramped ? null : <Button title="Usar comando" loading={form.sending} onPress={() => void controls.submit()} />}
    </View>
  )
}

const styles = StyleSheet.create({
  // Encolhe junto com o teclado: quem rola são os campos e a lista, nunca o botão.
  card: { flexShrink: 1, gap: spacing.sm, margin: spacing.sm, padding: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderNormal, backgroundColor: colors.bgSurface },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  titles: { flex: 1, minWidth: 0 },
  title: { color: colors.textStrong, fontSize: fontSize.md, fontWeight: '700' },
  bot: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '400' },
  description: { color: colors.textMuted, fontSize: fontSize.xs },
  fields: { flexGrow: 0, flexShrink: 1, minHeight: 76, maxHeight: 280 },
  fieldsContent: { gap: spacing.md },
  error: { color: colors.textDanger, fontSize: fontSize.sm }
})
