import { useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { showToast } from '../../../shared/store/toastStore'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { Input } from '../../../shared/ui/Input'
import { fetchNotice, sendExplanation, type NoticeView } from '../api/notices'
import { explainError, itemNames, MAX_EXPLANATION, noticeStatus } from '../lib/noticeText'

function ExplainForm({ busy, onCancel, onSend }: { busy: boolean; onCancel: () => void; onSend: (text: string) => void }) {
  const [text, setText] = useState('')
  return (
    <View style={styles.group}>
      <Input
        label="Sua explicação"
        value={text}
        onChangeText={setText}
        multiline
        maxLength={MAX_EXPLANATION}
        placeholder="Conte o contexto para o time"
        style={styles.editor}
      />
      <Text style={styles.hint}>Só o time da Salinha lê. Uma explicação por aviso, até {MAX_EXPLANATION} letras.</Text>
      <Button title="Enviar explicação" variant="contrast" loading={busy} disabled={!text.trim()} onPress={() => onSend(text)} />
      <Button title="Cancelar" variant="secondary" disabled={busy} onPress={onCancel} />
    </View>
  )
}

/** Os botões do aviso em aberto. */
function NoticeActions({ notice, onWrite }: { notice: NoticeView; onWrite: () => void }) {
  const router = useRouter()
  if (notice.closed) return null
  return (
    <View style={styles.group}>
      {notice.can_explain ? <Button title="Me explicar" variant="contrast" onPress={onWrite} /> : null}
      {notice.items.length > 0 ? (
        <Button
          title="Ajustar perfil"
          variant="secondary"
          onPress={() => router.push({ pathname: '/configuracoes/[secao]', params: { secao: 'profiles' } })}
        />
      ) : null}
    </View>
  )
}

/** O aviso do time: motivo, prazo, "Me explicar" e "Ajustar perfil". `full`: na página, com o texto, o motivo e os itens (na DM eles já estão na mensagem). */
export function NoticeCard({ id, full = false }: { id: string; full?: boolean }) {
  const [notice, setNotice] = useState<NoticeView | null>(null)
  const [failed, setFailed] = useState(false)
  const [writing, setWriting] = useState(false)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    let alive = true
    fetchNotice(id)
      .then((n) => alive && setNotice(n))
      .catch(() => alive && setFailed(true))
    return () => {
      alive = false
    }
  }, [id])

  if (failed && full) return <Text style={styles.hint}>Este aviso não existe ou não é para a sua conta.</Text>
  if (!notice) return null
  const send = (text: string): void => {
    setBusy(true)
    sendExplanation(id, text)
      .then(setNotice)
      .catch((err: unknown) => showToast(explainError(err), 'error'))
      .finally(() => setBusy(false))
  }
  return (
    <View style={styles.card}>
      <Text accessibilityRole="header" style={styles.title}>
        Aviso do time da Salinha
      </Text>
      {full ? <Text style={styles.body}>{notice.text}</Text> : null}
      <View>
        {full ? <Text style={styles.hint}>Motivo: {notice.rule}</Text> : null}
        {full && notice.items.length > 0 ? <Text style={styles.hint}>O que precisa mudar: {itemNames(notice.items)}</Text> : null}
        <Text style={styles.hint}>{noticeStatus(notice)}</Text>
      </View>
      {notice.explanation ? <Text style={styles.quote}>{notice.explanation}</Text> : null}
      {writing && notice.can_explain ? (
        <ExplainForm busy={busy} onCancel={() => setWriting(false)} onSend={send} />
      ) : (
        <NoticeActions notice={notice} onWrite={() => setWriting(true)} />
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  card: { marginTop: spacing.xs, maxWidth: 480, gap: spacing.md, padding: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.bgSecondary },
  group: { gap: spacing.sm },
  title: { color: colors.textStrong, fontSize: fontSize.md, fontWeight: '700' },
  body: { color: colors.textNormal, fontSize: fontSize.md, lineHeight: 22 },
  hint: { color: colors.textMuted, fontSize: fontSize.sm },
  quote: { color: colors.textStrong, fontSize: fontSize.sm, padding: spacing.sm, borderRadius: radius.md, backgroundColor: colors.bgSurface },
  editor: { minHeight: 112, paddingVertical: spacing.sm, textAlignVertical: 'top' }
})
