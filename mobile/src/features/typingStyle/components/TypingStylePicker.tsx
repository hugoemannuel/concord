import { useEffect } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { Input } from '../../../shared/ui/Input'
import { useAuthStore } from '../../auth/store/authStore'
import { ChipGroup, EditorSection, SubLabel } from '../../settings/components/profile/controls'
import type { TypingStyleSettings } from '../api/typingStyle'
import { TYPING_ANIMATIONS } from '../lib/typingAnimations'
import { CUSTOM_PHRASE, draftFrom, draftPhrase, limitText, sameDraft, type TypingStyleDraft } from '../lib/typingStyleDraft'
import { useTypingStyleStore } from '../store/typingStyleStore'
import { TypingLine } from './TypingLine'

/** O campo da frase escrita pela pessoa, com o limite do servidor. */
function OwnPhrase({ text, max, onChange }: { text: string; max: number; onChange: (text: string) => void }) {
  return (
    <View style={styles.own}>
      <Input label="Sua frase" value={text} placeholder="tá digitando do sofá" onChangeText={(t) => onChange(limitText(t, max))} />
      <View style={styles.hint}>
        <Text style={styles.hintText}>Só texto, sem link, menção nem formatação. Seu nome aparece sempre antes.</Text>
        <Text style={styles.count}>
          {[...text].length}/{max}
        </Text>
      </View>
    </View>
  )
}

function Preview({ saved, draft }: { saved: TypingStyleSettings; draft: TypingStyleDraft }) {
  const user = useAuthStore((s) => s.user)
  return (
    <View style={styles.preview}>
      <TypingLine names={[user?.display_name || user?.username || '']} style={{ animation: draft.animation, phrase: draftPhrase(draft, saved.phrases) }} />
    </View>
  )
}

/** Configurações → Perfis: o "digitando" personalizado, como no desktop (docs/adr/0118). */
export function TypingStylePicker() {
  const { saved, draft, saving, error, load, change, save } = useTypingStyleStore()
  useEffect(() => void load(), [load])
  if (!saved || !draft) return null
  const phrases = [{ id: '', label: 'está digitando' }, ...saved.phrases.map((p) => ({ id: p.id, label: p.text })), { id: CUSTOM_PHRASE, label: 'Escrever a minha' }]
  return (
    <EditorSection title="Quando você digita" description="Escolha a animação e a frase que os outros veem enquanto você escreve. Vale em todos os seus aparelhos.">
      <Preview saved={saved} draft={draft} />
      <SubLabel>Animação</SubLabel>
      <ChipGroup label="Animação" options={TYPING_ANIMATIONS} value={draft.animation} onPick={(animation) => change({ animation })} />
      <SubLabel>Frase</SubLabel>
      <ChipGroup label="Frase" options={phrases} value={draft.choice} onPick={(choice) => change({ choice })} />
      {draft.choice === CUSTOM_PHRASE ? <OwnPhrase text={draft.text} max={saved.max_text} onChange={(text) => change({ text })} /> : null}
      {error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          Não deu para salvar: {error}
        </Text>
      ) : null}
      <Button title="Salvar" loading={saving} disabled={sameDraft(draftFrom(saved), draft)} onPress={() => void save()} />
    </EditorSection>
  )
}

const styles = StyleSheet.create({
  preview: { minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: spacing.md, borderRadius: radius.md, backgroundColor: colors.bgInput },
  own: { gap: spacing.xs },
  hint: { flexDirection: 'row', gap: spacing.md },
  hintText: { flex: 1, color: colors.textMuted, fontSize: fontSize.xs },
  count: { color: colors.textMuted, fontSize: fontSize.xs },
  error: { color: colors.textDanger, fontSize: fontSize.sm }
})
