import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MAX_CONTENT_WIDTH, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { IconButton } from '../../../shared/ui/IconButton'
import { Input } from '../../../shared/ui/Input'
import { KeyboardScreen } from '../../../shared/ui/KeyboardScreen'
import { UnsavedGuard, useUnsavedMark } from '../../../shared/ui/UnsavedGuard'
import { submitLabel, useProposalForm } from '../hooks/useProposalForm'
import { pickImages } from '../lib/pickImages'
import { MAX_DESCRIPTION, MAX_IMAGES, MAX_TITLE } from '../lib/proposals'
import { useProposalStore } from '../store/proposalStore'
import { ImageStrip } from './ImageStrip'

interface ProposalFormScreenProps {
  proposalId?: string
  onClose: () => void
}

/** Proposta nova, ou a edição da que veio em `proposalId`. Com algo escrito, voltar pergunta antes. */
export function ProposalFormScreen(props: ProposalFormScreenProps) {
  return <UnsavedGuard onBack={props.onClose}>{(back) => <Form {...props} onBack={back} />}</UnsavedGuard>
}

function Form({ proposalId, onClose, onBack }: ProposalFormScreenProps & { onBack: () => void }) {
  const proposal = useProposalStore((s) => s.proposals.find((p) => p.id === proposalId))
  const form = useProposalForm(proposal, onClose)
  const { images, saving } = form
  useUnsavedMark(form.dirty)
  const editing = Boolean(proposal)
  const full = images.drafts.length >= MAX_IMAGES
  const addImages = async (): Promise<void> => images.add(await pickImages(MAX_IMAGES - images.drafts.length).catch(() => []))

  return (
    <KeyboardScreen style={styles.screen}>
      <View style={styles.header}>
        <IconButton icon="arrow-back" label="Voltar" onPress={onBack} />
        <Text accessibilityRole="header" numberOfLines={1} style={styles.title}>
          {editing ? 'Editar proposta' : 'Propor uma melhoria'}
        </Text>
      </View>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {editing ? null : (
          <Text style={styles.hint}>Todo mundo vota por 7 dias. Se tiver mais sim do que não, a ideia vai para o time tech e vira uma issue no GitHub.</Text>
        )}
        <Input label="Título" value={form.title} maxLength={MAX_TITLE} placeholder="Ex.: Modo claro para o app" onChangeText={form.setTitle} />
        <View style={styles.field}>
          <Input
            label="Descrição (opcional)"
            value={form.description}
            maxLength={MAX_DESCRIPTION}
            placeholder="Explique o problema e como você imagina a solução."
            multiline
            textAlignVertical="top"
            style={styles.description}
            onChangeText={form.setDescription}
          />
          <Text style={styles.counter}>
            {form.description.length}/{MAX_DESCRIPTION}
          </Text>
        </View>
        <View style={styles.field}>
          <Text style={styles.label}>Imagens (opcional, até {MAX_IMAGES})</Text>
          <ImageStrip drafts={images.drafts} onRemove={images.remove} />
          {images.drafts.length === 0 ? <Text style={styles.hint}>PNG, JPG, WebP ou GIF de até 8 MB.</Text> : null}
          <Button title="Adicionar imagem" variant="secondary" disabled={full} onPress={() => void addImages()} />
        </View>
      </ScrollView>
      <View style={styles.footer}>
        <Button title={submitLabel({ editing, saving, uploading: images.uploading })} disabled={!form.ready} onPress={() => void form.submit()} />
      </View>
    </KeyboardScreen>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bgPrimary },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.sm },
  title: { flex: 1, color: colors.textStrong, fontSize: fontSize.lg, fontWeight: '700' },
  content: { width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center', gap: spacing.lg, padding: spacing.lg },
  field: { gap: spacing.sm },
  label: { color: colors.textSecondary, fontSize: fontSize.xs, fontWeight: '700', textTransform: 'uppercase' },
  hint: { color: colors.textMuted, fontSize: fontSize.sm },
  description: { minHeight: 140, paddingVertical: spacing.sm },
  counter: { alignSelf: 'flex-end', color: colors.textFaint, fontSize: fontSize.xs },
  footer: { padding: spacing.md, borderTopWidth: 1, borderTopColor: colors.borderSubtle }
})
