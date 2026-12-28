import { Ionicons } from '@expo/vector-icons'
import * as Clipboard from 'expo-clipboard'
import { useState } from 'react'
import { Image, Platform, StyleSheet, Text, TextInput, View } from 'react-native'
import { mediaSrc } from '../../../shared/lib/mediaUrl'
import { showToast } from '../../../shared/store/toastStore'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import type { MessageSnapshot, ProfileSnapshot, ReportItem, ReportStatus } from '../api/reports'
import { categoryLabel, isSensitiveCategory, REPORT_MAX_DETAILS } from '../lib/reportMeta'

const STATUS_META: Record<ReportStatus, { label: string; bg: string; fg: string }> = {
  open: { label: 'Em aberto', bg: 'rgba(252,181,41,0.16)', fg: colors.textWarning },
  resolved: { label: 'Resolvida', bg: 'rgba(94,180,121,0.16)', fg: colors.textPositive },
  dismissed: { label: 'Arquivada', bg: colors.bgAccent, fg: colors.textMuted }
}

const MONO = Platform.select({ ios: 'Courier', android: 'monospace', default: 'monospace' })

function ImageToggleButton({ title, onPress }: { title: string; onPress: () => void }) {
  return <Button title={title} variant="secondary" onPress={onPress} />
}

function SafeLinksList({ links }: { links?: string[] }) {
  if (!links?.length) return null
  const copyLink = async (link: string): Promise<void> => {
    try {
      await Clipboard.setStringAsync(link)
      showToast('Link copiado.')
    } catch {
      showToast('Não foi possível copiar o link.', 'error')
    }
  }
  return (
    <View style={styles.subGroup}>
      <Text style={styles.mutedSmall}>Links capturados (não clicáveis):</Text>
      {links.map((link, idx) => (
        <View key={`${link}-${idx}`} style={styles.linkRow}>
          <Text selectable style={styles.codeText}>
            {link}
          </Text>
          <Button title="Copiar link" variant="secondary" onPress={() => void copyLink(link)} />
        </View>
      ))}
    </View>
  )
}

function SensitiveMediaBlock({ url, label, sensitive }: { url?: string | null; label: string; sensitive: boolean }) {
  const [revealed, setRevealed] = useState(!sensitive)
  const src = mediaSrc(url)
  if (!src) return null

  return (
    <View style={styles.mediaBox}>
      <View style={styles.mediaFrame}>
        <Image accessibilityLabel={label} source={{ uri: src }} resizeMode="contain" blurRadius={revealed ? 0 : 18} style={styles.mediaImg} />
        {!revealed ? (
          <View style={styles.spoilerOverlay}>
            <Text style={styles.spoilerText}>Conteúdo sensível ocultado</Text>
            <ImageToggleButton title="Mostrar imagem" onPress={() => setRevealed(true)} />
          </View>
        ) : null}
      </View>
      {sensitive && revealed ? (
        <View style={styles.alignEnd}>
          <ImageToggleButton title="Ocultar imagem" onPress={() => setRevealed(false)} />
        </View>
      ) : null}
    </View>
  )
}

function MessageEvidence({ msg, sensitive }: { msg: MessageSnapshot; sensitive: boolean }) {
  const channelTag = msg.channel_name ? `#${msg.channel_name}` : 'DM ou grupo'
  const author = msg.author_name || msg.author_username || 'Usuário'
  return (
    <View style={styles.evidenceBox}>
      <View style={styles.between}>
        <Text style={styles.strongSmall}>{author}</Text>
        <Text style={styles.mutedSmall}>{channelTag}</Text>
      </View>
      {msg.content ? <Text style={styles.normalBody}>{msg.content}</Text> : null}
      {msg.sticker_name ? <Text style={styles.mutedSmall}>Figurinha: :{msg.sticker_name}:</Text> : null}
      {msg.poll_question ? <Text style={styles.mutedSmall}>Enquete: {msg.poll_question}</Text> : null}
      {msg.attachments?.length ? (
        <View style={styles.chipRow}>
          {msg.attachments.map((att) => (
            <View key={att.id} style={styles.chip}>
              <Text style={styles.mutedSmall}>{`${att.filename} (${att.kind})`}</Text>
            </View>
          ))}
        </View>
      ) : null}
      <SensitiveMediaBlock url={msg.gif_url} label="GIF da mensagem denunciada" sensitive={sensitive} />
    </View>
  )
}

function ProfileEvidence({ profile, sensitive }: { profile: ProfileSnapshot; sensitive: boolean }) {
  const sp = profile.server_profile
  const avatar = sp?.avatar_url ?? profile.avatar_url
  const banner = sp?.banner_url ?? profile.banner_url
  const bio = sp?.bio ?? profile.bio
  const statusText = sp?.status_text ?? profile.status_text
  const allLinks = [...(profile.links ?? []), ...(sp?.links ?? [])]

  return (
    <View style={styles.evidenceBox}>
      <View style={styles.rowWrap}>
        <Text style={styles.strongSmall}>{sp?.nickname || profile.display_name}</Text>
        <Text style={styles.mutedSmall}>@{profile.username}</Text>
      </View>
      {statusText ? <Text style={styles.mutedSmall}>Nota: {statusText}</Text> : null}
      {profile.typing_text ? <Text style={styles.mutedSmall}>Quando digita: {profile.typing_text}</Text> : null}
      {bio ? <Text style={styles.normalBody}>{bio}</Text> : null}
      <SensitiveMediaBlock url={avatar} label="Avatar denunciado" sensitive={sensitive} />
      <SensitiveMediaBlock url={banner} label="Banner denunciado" sensitive={sensitive} />
      <SafeLinksList links={allLinks} />
    </View>
  )
}

function ResolveControls({ busy, onResolve }: { busy: boolean; onResolve: (action: 'resolved' | 'dismissed', note: string) => Promise<void> }) {
  const [note, setNote] = useState('')
  return (
    <View style={styles.resolveBox}>
      <TextInput
        maxLength={REPORT_MAX_DETAILS}
        value={note}
        onChangeText={setNote}
        placeholder="Nota da resolução (opcional)"
        placeholderTextColor={colors.textFaint}
        style={styles.noteInput}
      />
      <View style={styles.actionRow}>
        <View style={styles.flex1}>
          <Button title="Arquivar" variant="secondary" disabled={busy} onPress={() => void onResolve('dismissed', note)} />
        </View>
        <View style={styles.flex1}>
          <Button title="Resolver" variant="primary" loading={busy} onPress={() => void onResolve('resolved', note)} />
        </View>
      </View>
    </View>
  )
}

function ReportHeader({ report }: { report: ReportItem }) {
  const st = STATUS_META[report.status]
  const when = new Date(report.created_at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
  const reporter = report.reporter_name || report.reporter_username || 'Usuário'
  return (
    <View style={styles.headerRow}>
      <Ionicons name="flag" size={16} color={colors.textDanger} style={styles.flagIcon} />
      <View style={styles.flex1}>
        <Text style={styles.categoryTitle}>{categoryLabel(report.category)}</Text>
        <Text style={styles.mutedSmall}>
          Por {reporter} · {when}
          {report.server_name ? ` · ${report.server_name}` : ''}
        </Text>
      </View>
      <View style={[styles.badge, { backgroundColor: st.bg }]}>
        <Text style={[styles.badgeText, { color: st.fg }]}>{st.label}</Text>
      </View>
    </View>
  )
}

export interface ReportEvidenceCardProps {
  report: ReportItem
  busy?: boolean
  onResolve: (action: 'resolved' | 'dismissed', note: string) => Promise<void>
  onJumpToMessage?: () => void
  onDeleteMessage?: () => void
}

/** Cartão com snapshot da evidência (imagem ocultável se sensível, links não clicáveis e controles de resolução). */
export function ReportEvidenceCard({ report, busy = false, onResolve, onJumpToMessage, onDeleteMessage }: ReportEvidenceCardProps) {
  const sensitive = isSensitiveCategory(report.category)
  return (
    <View style={styles.card}>
      <ReportHeader report={report} />
      {report.details ? (
        <View style={styles.detailsBox}>
          <Text style={styles.detailsText}>{report.details}</Text>
        </View>
      ) : null}
      {report.evidence_snapshot.message ? (
        <MessageEvidence msg={report.evidence_snapshot.message} sensitive={sensitive} />
      ) : null}
      {report.evidence_snapshot.profile ? (
        <ProfileEvidence profile={report.evidence_snapshot.profile} sensitive={sensitive} />
      ) : null}
      {onJumpToMessage ? <Button title="Ir para mensagem" variant="secondary" onPress={onJumpToMessage} /> : null}
      {onDeleteMessage ? (
        <Button title="Excluir mensagem" variant="danger" disabled={busy} onPress={onDeleteMessage} />
      ) : null}
      {report.status === 'open' ? (
        <ResolveControls busy={busy} onResolve={onResolve} />
      ) : report.resolution_note ? (
        <View style={styles.resolvedNote}>
          <Text style={styles.mutedSmall}>
            Nota: {report.resolution_note}
            {report.resolver_name ? ` (${report.resolver_name})` : ''}
          </Text>
        </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  flex1: { flex: 1, minWidth: 0 },
  card: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    backgroundColor: colors.bgSurface,
    padding: spacing.lg,
    gap: spacing.md
  },
  headerRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  flagIcon: { marginTop: 2 },
  categoryTitle: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '700' },
  badge: { borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 3 },
  badgeText: { fontSize: fontSize.xs, fontWeight: '700' },
  detailsBox: { borderRadius: radius.md, backgroundColor: colors.bgAccent, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  detailsText: { color: colors.textNormal, fontSize: fontSize.xs },
  evidenceBox: {
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    backgroundColor: colors.bgInput,
    padding: spacing.md,
    gap: spacing.sm
  },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
  rowWrap: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.xs },
  strongSmall: { color: colors.textStrong, fontSize: fontSize.xs, fontWeight: '700' },
  mutedSmall: { color: colors.textMuted, fontSize: fontSize.xs },
  normalBody: { color: colors.textNormal, fontSize: fontSize.sm },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  chip: { borderRadius: radius.sm, backgroundColor: colors.bgAccent, paddingHorizontal: spacing.sm, paddingVertical: 2 },
  mediaBox: { gap: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.bgTertiary, padding: spacing.sm },
  mediaFrame: { height: 150, borderRadius: radius.sm, overflow: 'hidden', backgroundColor: colors.bgInput, justifyContent: 'center' },
  mediaImg: { width: '100%', height: '100%' },
  spoilerOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    padding: spacing.md
  },
  spoilerText: { color: colors.white, fontSize: fontSize.xs, fontWeight: '600' },
  alignEnd: { alignItems: 'flex-end' },
  subGroup: { gap: spacing.xs },
  linkRow: { borderRadius: radius.sm, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.bgSurface, padding: spacing.sm, gap: spacing.sm },
  codeText: { color: colors.textNormal, fontFamily: MONO, fontSize: fontSize.xs },
  resolveBox: { borderTopWidth: 1, borderTopColor: colors.borderSubtle, paddingTop: spacing.md, gap: spacing.sm },
  noteInput: {
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    backgroundColor: colors.bgInput,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    color: colors.textStrong,
    fontSize: fontSize.sm
  },
  actionRow: { flexDirection: 'row', gap: spacing.sm },
  resolvedNote: { borderTopWidth: 1, borderTopColor: colors.borderSubtle, paddingTop: spacing.sm }
})
