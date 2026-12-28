import { useEffect, useState } from 'react'
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import { Button } from '../../../shared/ui/Button'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import type { ReportDestination } from '../api/reports'
import {
  categoriesForTarget,
  DESTINATION_META,
  destinationNote,
  destinationsForTarget,
  REPORT_MAX_DETAILS,
  type ReportModalTarget,
  reportTitle
} from '../lib/reportMeta'
import { submitReportForm } from '../lib/reportSubmit'

interface ReportSheetProps {
  target: ReportModalTarget
  onClose: () => void
}

function TargetPreview({ target }: { target: ReportModalTarget }) {
  if (target.kind === 'message') {
    return (
      <View style={styles.previewBox}>
        <Text style={styles.previewTitle}>{target.authorName}</Text>
        <Text style={styles.previewSub} numberOfLines={3}>
          {target.preview || 'Mensagem selecionada'}
        </Text>
      </View>
    )
  }
  if (target.kind === 'server') {
    return (
      <View style={[styles.previewBox, styles.profilePreview]}>
        <Avatar name={target.name} uri={target.iconUrl} size={36} square />
        <Text style={[styles.previewTitle, styles.flex1]}>{target.name}</Text>
      </View>
    )
  }
  return (
    <View style={[styles.previewBox, styles.profilePreview]}>
      <Avatar name={target.displayName} uri={target.avatarUrl} size={36} />
      <View style={styles.flex1}>
        <Text style={styles.previewTitle} numberOfLines={1}>
          {target.displayName}
        </Text>
        {target.username ? (
          <Text style={styles.previewSub} numberOfLines={1}>
            @{target.username}
          </Text>
        ) : null}
      </View>
    </View>
  )
}

function DestinationPicker({
  options,
  note,
  value,
  onChange
}: {
  options: ReportDestination[]
  /** Com um destino só, não há o que escolher: diz para onde vai. */
  note: string
  value: ReportDestination
  onChange: (dest: ReportDestination) => void
}) {
  if (options.length <= 1) {
    return (
      <View style={styles.noticeBox}>
        <Text style={styles.noticeText}>{note}</Text>
      </View>
    )
  }
  return (
    <View style={styles.group}>
      <Text style={styles.legend}>Para quem enviar?</Text>
      {options.map((dest) => {
        const meta = DESTINATION_META[dest]
        const selected = value === dest
        return (
          <Pressable
            key={dest}
            accessibilityRole="radio"
            accessibilityLabel={`${meta.label}. ${meta.description}`}
            accessibilityState={{ checked: selected }}
            onPress={() => onChange(dest)}
            style={({ pressed }) => [styles.optionCard, selected && styles.optionSelected, pressed && styles.pressed]}
          >
            <View style={[styles.radioOuter, selected && styles.radioOuterActive]}>
              {selected ? <View style={styles.radioInner} /> : null}
            </View>
            <View style={styles.flex1}>
              <Text style={styles.optionTitle}>{meta.label}</Text>
              <Text style={styles.optionDesc}>{meta.description}</Text>
            </View>
          </Pressable>
        )
      })}
    </View>
  )
}

function CategoryList({
  target,
  value,
  onChange
}: {
  target: ReportModalTarget
  value: string
  onChange: (category: string) => void
}) {
  const categories = categoriesForTarget(target)
  return (
    <View style={styles.group}>
      <Text style={styles.legend}>Qual é o motivo?</Text>
      {categories.map((item) => {
        const selected = value === item.id
        return (
          <Pressable
            key={item.id}
            accessibilityRole="radio"
            accessibilityLabel={item.label}
            accessibilityState={{ checked: selected }}
            onPress={() => onChange(item.id)}
            style={({ pressed }) => [styles.categoryRow, selected && styles.optionSelected, pressed && styles.pressed]}
          >
            <View style={[styles.radioOuter, selected && styles.radioOuterActive]}>
              {selected ? <View style={styles.radioInner} /> : null}
            </View>
            <Text style={styles.categoryLabel}>{item.label}</Text>
          </Pressable>
        )
      })}
    </View>
  )
}

/** Folha modal de denúncia de mensagem, perfil ou servidor (espelho de ReportModal no desktop). */
export function ReportSheet({ target, onClose }: ReportSheetProps) {
  const destinations = destinationsForTarget(target)
  const categories = categoriesForTarget(target)
  const [destination, setDestination] = useState<ReportDestination>(destinations[0])
  const [category, setCategory] = useState<string>(categories[0].id)
  const [details, setDetails] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    setDestination(destinationsForTarget(target)[0])
    setCategory(categoriesForTarget(target)[0].id)
    setDetails('')
    setError(null)
    setSubmitting(false)
  }, [target])

  const submit = async (): Promise<void> => {
    setSubmitting(true)
    setError(null)
    const errMsg = await submitReportForm(target, { destination, category, details }, onClose)
    if (errMsg) setError(errMsg)
    setSubmitting(false)
  }

  const placeholder =
    category === 'other' ? 'Explique o motivo da denúncia' : 'Explique o que aconteceu (opcional)'

  return (
    <ModalSheet title={reportTitle(target)} onClose={submitting ? undefined : onClose}>
      <TargetPreview target={target} />

      <DestinationPicker options={destinations} note={destinationNote(target)} value={destination} onChange={setDestination} />

      <CategoryList
        target={target}
        value={category}
        onChange={(next) => {
          setCategory(next)
          setError(null)
        }}
      />

      <View style={styles.group}>
        <Text style={styles.legend}>Detalhes adicionais</Text>
        <TextInput
          multiline
          maxLength={REPORT_MAX_DETAILS}
          value={details}
          onChangeText={(text) => {
            setDetails(text)
            if (error) setError(null)
          }}
          placeholder={placeholder}
          placeholderTextColor={colors.textFaint}
          style={styles.textarea}
        />
      </View>

      {error ? (
        <Text accessibilityRole="alert" style={styles.errorText}>
          {error}
        </Text>
      ) : null}

      <View style={styles.actions}>
        <View style={styles.actionBtn}>
          <Button title="Cancelar" variant="secondary" disabled={submitting} onPress={onClose} />
        </View>
        <View style={styles.actionBtn}>
          <Button
            title="Enviar denúncia"
            variant="danger"
            loading={submitting}
            onPress={() => void submit()}
          />
        </View>
      </View>
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  flex1: { flex: 1, minWidth: 0 },
  previewBox: {
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    backgroundColor: colors.bgSurface,
    padding: spacing.md,
    gap: spacing.xs
  },
  profilePreview: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  previewTitle: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600' },
  previewSub: { color: colors.textMuted, fontSize: fontSize.xs },
  noticeBox: {
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    backgroundColor: colors.bgSurface,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm
  },
  noticeText: { color: colors.textSecondary, fontSize: fontSize.xs },
  group: { gap: spacing.xs },
  legend: {
    color: colors.textMuted,
    fontSize: fontSize.xs,
    fontWeight: '700',
    textTransform: 'uppercase'
  },
  optionCard: {
    minHeight: MIN_TOUCH,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    backgroundColor: colors.bgSurface,
    padding: spacing.md
  },
  categoryRow: {
    minHeight: MIN_TOUCH,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    backgroundColor: colors.bgInput,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm
  },
  optionSelected: { borderColor: colors.brand, backgroundColor: 'rgba(88,101,242,0.12)' },
  pressed: { backgroundColor: colors.bgAccent },
  radioOuter: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2
  },
  radioOuterActive: { borderColor: colors.brand },
  radioInner: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.brand },
  optionTitle: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600' },
  optionDesc: { color: colors.textMuted, fontSize: fontSize.xs },
  categoryLabel: { flex: 1, color: colors.textNormal, fontSize: fontSize.sm },
  textarea: {
    minHeight: 76,
    textAlignVertical: 'top',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    backgroundColor: colors.bgInput,
    padding: spacing.md,
    color: colors.textStrong,
    fontSize: fontSize.sm
  },
  errorText: { color: colors.textDanger, fontSize: fontSize.xs, fontWeight: '600' },
  actions: { flexDirection: 'row', gap: spacing.sm, paddingTop: spacing.xs },
  actionBtn: { flex: 1 }
})
