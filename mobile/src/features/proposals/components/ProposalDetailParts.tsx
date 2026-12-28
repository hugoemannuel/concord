import { useState, type ReactNode } from 'react'
import { Image, Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing, veil } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import { Button } from '../../../shared/ui/Button'
import { TextLink } from '../../../shared/ui/TextLink'
import { openLink } from '../../bots/lib/openLink'
import { MediaLightbox } from '../../chat/components/MediaLightbox'
import { remoteImage } from '../../chat/lib/chatFiles'
import type { Proposal, ProposalImage } from '../api/proposals'
import type { ProposalActions } from '../hooks/useProposalBoard'
import { canArchive } from '../lib/archive'
import { COLUMN_TONE, columnTitle } from '../lib/boardView'
import { canDeleteProposal, canEditProposal, proposalImageSrc, timeLeftLabel } from '../lib/proposals'
import { archiveWithUndo } from '../store/archiveActions'
import { MoveSheet } from './CardActionsSheet'
import type { CardViewer } from './ProposalCard'

/** Título de um bloco da proposta aberta. */
export function SideLabel({ children }: { children: ReactNode }) {
  return (
    <Text accessibilityRole="header" style={styles.sideLabel}>
      {children}
    </Text>
  )
}

/** Coluna atual, autor, tempo que falta e se foi editada. */
export function DetailByline({ proposal: p, now }: { proposal: Proposal; now: number }) {
  return (
    <View style={styles.byline}>
      <View style={styles.chip}>
        <View style={[styles.dot, { backgroundColor: COLUMN_TONE[p.status] }]} />
        <Text style={styles.chipText}>{columnTitle(p.status)}</Text>
      </View>
      <Avatar name={p.author_name} uri={p.author_avatar_url} size={20} />
      <Text style={styles.author}>{p.author_name}</Text>
      {p.status === 'voting' ? <Text style={styles.time}>{timeLeftLabel(p.voting_ends_at, now)} restantes</Text> : null}
      {p.edited_at ? <Text style={styles.faint}>(editada)</Text> : null}
    </View>
  )
}

/** Imagens da proposta (a primeira grande); tocar amplia. */
export function DetailImages({ images }: { images: ProposalImage[] }) {
  const [zoomed, setZoomed] = useState<number | null>(null)
  if (images.length === 0) return null
  return (
    <View style={styles.images}>
      {images.map((img, i) => (
        <Pressable
          key={img.id}
          accessibilityRole="imagebutton"
          accessibilityLabel={`Ampliar imagem ${i + 1}`}
          onPress={() => setZoomed(i)}
          style={[styles.thumb, i === 0 ? styles.first : styles.rest]}
        >
          <Image source={{ uri: proposalImageSrc(img.url) }} style={styles.image} resizeMode={i === 0 ? 'contain' : 'cover'} />
        </Pressable>
      ))}
      {zoomed !== null ? <MediaLightbox images={images.map((img) => ({ file: remoteImage(proposalImageSrc(img.url), 'Imagem da proposta') }))} initialIndex={zoomed} onClose={() => setZoomed(null)} /> : null}
    </View>
  )
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.fact}>
      <Text style={styles.factLabel}>{label}</Text>
      {children}
    </View>
  )
}

/** Autor, quando abriu e, fora da votação, quem está fazendo. */
export function DetailFacts({ proposal: p }: { proposal: Proposal }) {
  return (
    <View style={styles.block}>
      <SideLabel>Detalhes</SideLabel>
      <Fact label="Autor">
        <Text style={styles.value}>{p.author_name}</Text>
      </Fact>
      <Fact label="Aberta em">
        <Text style={styles.value}>{new Date(p.created_at).toLocaleDateString('pt-BR')}</Text>
      </Fact>
      {p.status === 'voting' ? null : (
        <Fact label="Fazendo">
          {p.assignee ? (
            <View style={styles.assignee}>
              <Avatar name={p.assignee.name} uri={p.assignee.avatar_url} size={20} />
              <Text style={styles.assigneeName}>{p.assignee.name}</Text>
            </View>
          ) : (
            <Text style={[styles.value, styles.faint]}>Ninguém ainda</Text>
          )}
        </Fact>
      )}
    </View>
  )
}

interface DetailActionsProps {
  proposal: Proposal
  viewer: CardViewer
  busy: boolean
  actions: ProposalActions
  onEdit: () => void
}

/** Quero desenvolver, issue, mover (time tech), arquivar, editar e excluir: só o que a pessoa pode. */
export function DetailActions({ proposal: p, viewer, busy, actions, onEdit }: DetailActionsProps) {
  const { meId, isTech, now } = viewer
  const [moving, setMoving] = useState(false)
  const canEdit = canEditProposal(p, meId, isTech, now)
  const canDelete = canDeleteProposal(p, meId, isTech)
  if (!p.github_issue_url && !canEdit && !canDelete) return null
  return (
    <View style={styles.block}>
      <SideLabel>Ações</SideLabel>
      {p.github_issue_url ? <TextLink title={`Issue #${p.github_issue_number} no GitHub`} onPress={() => openLink(p.github_issue_url as string)} /> : null}
      {isTech ? <TechActions proposal={p} busy={busy} actions={actions} onMoveMenu={() => setMoving(true)} /> : null}
      {canEdit ? <Button title="Editar" variant="secondary" disabled={busy} onPress={onEdit} /> : null}
      {canDelete ? <Button title="Excluir" variant="danger" disabled={busy} onPress={actions.onDelete} /> : null}
      {moving ? <MoveSheet status={p.status} onMove={(status) => void actions.onMove(status)} onClose={() => setMoving(false)} /> : null}
    </View>
  )
}

function TechActions({ proposal: p, busy, actions, onMoveMenu }: { proposal: Proposal; busy: boolean; actions: ProposalActions; onMoveMenu: () => void }) {
  return (
    <>
      {p.status === 'proposed' ? <Button title="Quero desenvolver" variant="contrast" disabled={busy} onPress={() => void actions.onMove('in_progress')} /> : null}
      <Button title="Mover para…" variant="secondary" disabled={busy} onPress={onMoveMenu} />
      {canArchive(p, true) ? <Button title="Arquivar" variant="secondary" disabled={busy} onPress={() => void archiveWithUndo(p.id)} /> : null}
    </>
  )
}

const styles = StyleSheet.create({
  sideLabel: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '700', textTransform: 'uppercase' },
  byline: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.pill, backgroundColor: veil(0.05) },
  chipText: { color: colors.textSecondary, fontSize: fontSize.sm, fontWeight: '600' },
  dot: { width: 8, height: 8, borderRadius: 4 },
  author: { flexShrink: 1, color: colors.textNormal, fontSize: fontSize.sm, fontWeight: '500' },
  time: { color: colors.textWarning, fontSize: fontSize.sm },
  faint: { color: colors.textFaint, fontSize: fontSize.sm },
  images: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  thumb: { overflow: 'hidden', borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.bgInput },
  first: { width: '100%', aspectRatio: 16 / 9 },
  rest: { flex: 1, maxWidth: '33%', aspectRatio: 1 },
  image: { width: '100%', height: '100%' },
  block: { gap: spacing.md },
  fact: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  factLabel: { color: colors.textMuted, fontSize: fontSize.sm },
  value: { flexShrink: 1, color: colors.textNormal, fontSize: fontSize.sm, textAlign: 'right' },
  assignee: { flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
  assigneeName: { flexShrink: 1, color: colors.textNormal, fontSize: fontSize.sm }
})
