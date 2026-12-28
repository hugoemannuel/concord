import { Ionicons } from '@expo/vector-icons'
import { useState } from 'react'
import { Image, Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import { IconButton } from '../../../shared/ui/IconButton'
import { openLink } from '../../bots/lib/openLink'
import type { Proposal, ProposalImage } from '../api/proposals'
import type { ProposalActions } from '../hooks/useProposalBoard'
import { canArchive } from '../lib/archive'
import { cardMenuGroups } from '../lib/cardMenu'
import { canDeleteProposal, canVote, proposalImageSrc } from '../lib/proposals'
import { CardActionsSheet } from './CardActionsSheet'
import { CardVotes, VoteButtons } from './ProposalVotes'

export interface CardViewer {
  meId: string | null
  isTech: boolean
  now: number
}

interface ProposalCardProps {
  proposal: Proposal
  viewer: CardViewer
  busy: boolean
  actions: ProposalActions
  onOpen: () => void
}

/** Cartão do quadro: capa, título, resumo, votação e quem está com ela. Tocar abre a proposta. */
export function ProposalCard({ proposal: p, viewer, busy, actions, onOpen }: ProposalCardProps) {
  const { meId, isTech, now } = viewer
  const [menu, setMenu] = useState(false)
  const groups = cardMenuGroups({ status: p.status, isTech, canArchive: canArchive(p, isTech), canDelete: canDeleteProposal(p, meId, isTech) })
  return (
    <View style={styles.card}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Abrir proposta: ${p.title}`} onPress={onOpen} style={({ pressed }) => [styles.open, pressed && styles.pressed]}>
        <Cover images={p.images} />
        <Text style={styles.title}>{p.title}</Text>
        {p.description ? (
          <Text numberOfLines={2} style={styles.description}>
            {p.description}
          </Text>
        ) : null}
        <CardVotes proposal={p} now={now} />
      </Pressable>
      {canVote(p, now) ? <VoteButtons myVote={p.my_vote} busy={busy} onVote={(approve) => void actions.onVote(approve)} onRemoveVote={() => void actions.onRemoveVote()} /> : null}
      <Footer proposal={p} meId={meId} onMenu={groups.length > 0 && !busy ? () => setMenu(true) : undefined} />
      {menu ? <CardActionsSheet proposalId={p.id} groups={groups} actions={actions} onClose={() => setMenu(false)} /> : null}
    </View>
  )
}

/** Primeira imagem como capa e "+N" das outras. */
function Cover({ images }: { images: ProposalImage[] }) {
  if (!images[0]) return null
  return (
    <View style={styles.cover}>
      <Image source={{ uri: proposalImageSrc(images[0].url) }} style={styles.image} resizeMode="cover" />
      {images.length > 1 ? <Text style={styles.more}>+{images.length - 1}</Text> : null}
    </View>
  )
}

/** Rodapé: autor, comentários, número da issue, quem está desenvolvendo e o "…". */
function Footer({ proposal: p, meId, onMenu }: { proposal: Proposal; meId: string | null; onMenu?: () => void }) {
  return (
    <View style={styles.footer}>
      <Avatar name={p.author_name} uri={p.author_avatar_url} size={20} />
      <Text numberOfLines={1} style={styles.author}>
        {p.author_name}
      </Text>
      <CommentCount count={p.comment_count} />
      {p.github_issue_url ? <IssueChip number={p.github_issue_number} url={p.github_issue_url} /> : null}
      <AssigneeAvatar proposal={p} meId={meId} />
      {onMenu ? <IconButton icon="ellipsis-horizontal" label="Ações da proposta" onPress={onMenu} /> : null}
    </View>
  )
}

export function CommentCount({ count }: { count: number }) {
  if (count === 0) return null
  return (
    <View accessible accessibilityLabel={`${count} ${count === 1 ? 'comentário' : 'comentários'}`} style={styles.comments}>
      <Ionicons name="chatbubble-outline" size={14} color={colors.textMuted} />
      <Text style={styles.small}>{count}</Text>
    </View>
  )
}

function IssueChip({ number, url }: { number?: number | null; url: string }) {
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={`Issue #${number} no GitHub`} onPress={() => openLink(url)} style={styles.issue}>
      <Text style={styles.issueText}>#{number}</Text>
    </Pressable>
  )
}

/** Quem do time está com o card, fora da votação (contorno verde). */
function AssigneeAvatar({ proposal: p, meId }: { proposal: Proposal; meId: string | null }) {
  const a = p.assignee
  if (!a || p.status === 'voting') return null
  return (
    <View accessible accessibilityLabel={a.id === meId ? 'Com você' : `Com ${a.name}`} style={styles.assignee}>
      <Avatar name={a.name} uri={a.avatar_url} size={20} />
    </View>
  )
}

const styles = StyleSheet.create({
  card: { gap: spacing.md, padding: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.bgSurface },
  open: { gap: spacing.sm, borderRadius: radius.md },
  pressed: { opacity: 0.8 },
  cover: { width: '100%', aspectRatio: 16 / 9, overflow: 'hidden', borderRadius: radius.md, backgroundColor: colors.bgInput },
  image: { width: '100%', height: '100%' },
  // Por cima da foto: sempre escuro, nos dois temas.
  more: { position: 'absolute', right: spacing.xs, bottom: spacing.xs, paddingHorizontal: 6, borderRadius: radius.pill, overflow: 'hidden', backgroundColor: 'rgba(0,0,0,0.7)', color: colors.white, fontSize: fontSize.xs, fontWeight: '600' },
  title: { color: colors.textStrong, fontSize: fontSize.md, fontWeight: '600' },
  description: { color: colors.textMuted, fontSize: fontSize.sm },
  footer: { minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderTopWidth: 1, borderTopColor: colors.borderSubtle, paddingTop: spacing.xs },
  author: { flex: 1, color: colors.textSecondary, fontSize: fontSize.sm },
  comments: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  small: { color: colors.textMuted, fontSize: fontSize.sm },
  issue: { minHeight: MIN_TOUCH, justifyContent: 'center', paddingHorizontal: spacing.xs },
  issueText: { color: colors.textBrand, fontSize: fontSize.sm, fontWeight: '600' },
  assignee: { padding: 2, borderRadius: radius.pill, borderWidth: 2, borderColor: colors.textPositive }
})
