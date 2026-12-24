import { useState } from 'react'
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import { useAuthStore } from '../../auth/store/authStore'
import { showToast } from '../../../shared/store/toastStore'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { ConfirmSheet } from '../../../shared/ui/ConfirmSheet'
import { IconButton } from '../../../shared/ui/IconButton'
import { actionErrorMessage } from '../../servers/lib/permissionErrors'
import { useServerExpressions, type ManagedExpression, type ManagedKind, type NewExpression } from '../hooks/useServerExpressions'
import { canAddExpression, canManageExpression, expressionCountText, isExpressionFull } from '../lib/expressionRules'
import { EXPRESSION_TEXTS, expressionDisplayName, soundMeta, uploaderMeta } from '../lib/expressionTexts'
import { ExpressionImage } from './ExpressionImage'
import { NameEditForm } from './NameEditForm'
import { SoundEmoji } from '../../soundboard/components/SoundEmoji'
import type { UploadFile } from '../../../shared/api/upload'
import type { ExpressionEditValues } from '../lib/expressionEdit'
import { UploadSoundSheet } from './UploadSoundSheet'
import { UploadExpressionSheet } from './UploadExpressionSheet'

/** Quantas linhas aparecem de cada vez: cada uma baixa a imagem, e um servidor pode ter 250 emojis. */
const PAGE = 50

/** O que vai embaixo do nome: quem enviou e, nos sons, a duração. */
function metaOf(kind: ManagedKind, item: ManagedExpression): string | undefined {
  if (kind === 'sound') return soundMeta(item.duration_ms ?? 0, item.uploader_name)
  return kind === 'sticker' ? uploaderMeta(item.uploader_name) : undefined
}

interface RowProps {
  kind: ManagedKind
  item: ManagedExpression
  manageable: boolean
  editing: boolean
  onEdit: () => void
  onDelete: () => void
  onDone: () => void
  save: (values: ExpressionEditValues) => Promise<void>
}

function Row({ kind, item, manageable, editing, onEdit, onDelete, onDone, save }: RowProps) {
  const texts = EXPRESSION_TEXTS[kind]
  const meta = metaOf(kind, item)
  return (
    <View style={styles.row}>
      <View style={styles.line}>
        {kind === 'sound' ? (
          <View style={styles.sound}>
            <SoundEmoji emoji={item.emoji} size={22} />
          </View>
        ) : (
          <ExpressionImage kind={kind} id={item.id} size={kind === 'emoji' ? 40 : 56} />
        )}
        <View style={styles.texts}>
          <Text style={styles.name} numberOfLines={1}>
            {expressionDisplayName(kind, item.name)}
          </Text>
          {meta ? <Text style={styles.meta}>{meta}</Text> : null}
        </View>
        {manageable && !editing ? (
          <>
            <IconButton icon="pencil-outline" label={texts.edit} onPress={onEdit} />
            <IconButton icon="trash-outline" label={texts.remove} danger onPress={onDelete} />
          </>
        ) : null}
      </View>
      {editing ? <NameEditForm kind={kind} initialName={item.name} initialEmoji={kind === 'sound' ? (item.emoji ?? '') : undefined} failMessage={texts.editFail} save={save} onDone={onDone} /> : null}
    </View>
  )
}

function Body({ status, empty, kind, onRetry, children }: { status: string; empty: boolean; kind: ManagedKind; onRetry: () => void; children: React.ReactNode }) {
  const texts = EXPRESSION_TEXTS[kind]
  if (status === 'loading' && empty) return <ActivityIndicator color={colors.brand} style={styles.spinner} />
  if (status === 'error' && empty) {
    return (
      <View style={styles.failed}>
        <Text style={styles.muted}>{texts.loadError}</Text>
        <Button title="Tentar de novo" variant="secondary" onPress={onRetry} />
      </View>
    )
  }
  if (empty) return <Text style={styles.empty}>{texts.empty}</Text>
  return <View style={styles.list}>{children}</View>
}

function UploadSheet({ kind, upload, onClose }: { kind: ManagedKind; upload: (input: NewExpression, file: UploadFile) => Promise<void>; onClose: () => void }) {
  if (kind === 'sound') return <UploadSoundSheet upload={upload} onClose={onClose} />
  return <UploadExpressionSheet kind={kind} upload={(name, file) => upload({ name }, file)} onClose={onClose} />
}

/** A gestão de emojis, figurinhas ou sons do servidor: lista com prévia, envio, renomear e apagar com confirmação. */
export function ExpressionManager({ kind, serverId, perms }: { kind: ManagedKind; serverId: string; perms: number }) {
  const texts = EXPRESSION_TEXTS[kind]
  const meId = useAuthStore((s) => s.user?.id)
  const list = useServerExpressions(kind, serverId)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<ManagedExpression | null>(null)
  const [adding, setAdding] = useState(false)
  const [shown, setShown] = useState(PAGE)
  const rest = list.items.length - shown
  const canAdd = canAddExpression(kind, perms)
  const full = isExpressionFull(kind, list.items.length)
  const remove = async (): Promise<void> => {
    if (!deleting) return
    try {
      await list.remove(deleting.id)
    } catch (err) {
      showToast(actionErrorMessage(err, texts.deleteFail), 'error')
    }
  }
  return (
    <View style={styles.section}>
      <Text style={styles.description}>{texts.description}</Text>
      <View style={styles.toolbar}>
        <Text style={styles.count}>{expressionCountText(kind, list.items.length)}</Text>
        {canAdd ? <Button title={texts.add} onPress={() => setAdding(true)} disabled={full} /> : null}
      </View>
      {canAdd && full ? <Text style={styles.muted}>Limite atingido: apague um para adicionar outro.</Text> : null}
      <Body status={list.status} empty={list.items.length === 0} kind={kind} onRetry={list.retry}>
        {list.items.slice(0, shown).map((item) => (
          <Row
            key={item.id}
            kind={kind}
            item={item}
            manageable={canManageExpression(item, meId, perms)}
            editing={editingId === item.id}
            onEdit={() => setEditingId(item.id)}
            onDelete={() => setDeleting(item)}
            onDone={() => setEditingId(null)}
            save={(values) => list.edit(item.id, values)}
          />
        ))}
      </Body>
      {rest > 0 ? <Button title={`Ver mais (${rest})`} variant="secondary" onPress={() => setShown(shown + PAGE)} /> : null}
      {adding ? <UploadSheet kind={kind} upload={list.upload} onClose={() => setAdding(false)} /> : null}
      {deleting ? (
        <ConfirmSheet title={texts.deleteTitle} confirmLabel={texts.deleteTitle} onClose={() => setDeleting(null)} onConfirm={remove}>
          {texts.deleteBody(expressionDisplayName(kind, deleting.name))}
        </ConfirmSheet>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  section: { gap: spacing.md },
  description: { color: colors.textSecondary, fontSize: fontSize.sm },
  toolbar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  count: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '500' },
  muted: { color: colors.textMuted, fontSize: fontSize.xs },
  list: { borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderSubtle, overflow: 'hidden' },
  row: { gap: spacing.sm, padding: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.borderSubtle },
  line: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  sound: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, backgroundColor: colors.bgAccent },
  texts: { flex: 1, minWidth: 0 },
  name: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600' },
  meta: { color: colors.textMuted, fontSize: fontSize.xs },
  spinner: { paddingVertical: spacing.xl },
  failed: { gap: spacing.sm, alignItems: 'flex-start' },
  empty: { color: colors.textMuted, fontSize: fontSize.sm, textAlign: 'center', padding: spacing.xl, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderSubtle }
})
