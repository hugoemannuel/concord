import type { ReactNode } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { SettingsBlock } from '../../../shared/ui/SettingsBlock'

interface ContaPanelProps {
  /** O jogo. */
  title: string
  /** O que informar e de onde vem o resultado, um parágrafo por item. */
  about: string[]
  /** A conta vinculada: o nome em destaque e o resto; null = nenhuma. */
  linked: { name: string; detail: string } | null
  busy: boolean
  onSave: () => void
  onUnlink: () => void
  /** Os campos da conta. */
  children: ReactNode
}

/** O bloco de uma conta de jogo: a explicação, a conta vinculada, os campos, salvar e desvincular. */
export function ContaPanel({ title, about, linked, busy, onSave, onUnlink, children }: ContaPanelProps) {
  return (
    <SettingsBlock title={title}>
      {about.map((text) => (
        <Text key={text} style={styles.text}>
          {text}
        </Text>
      ))}
      {linked ? (
        <Text style={styles.linked}>
          Conta vinculada: <Text style={styles.strong}>{linked.name}</Text> {linked.detail}
        </Text>
      ) : null}
      {children}
      <View style={styles.actions}>
        <Button title="Salvar" label={`Salvar ${title}`} loading={busy} onPress={onSave} />
        {linked ? <Button title="Desvincular" label={`Desvincular ${title}`} variant="secondary" disabled={busy} onPress={onUnlink} /> : null}
      </View>
    </SettingsBlock>
  )
}

const styles = StyleSheet.create({
  text: { color: colors.textNormal, fontSize: fontSize.sm },
  linked: { color: colors.textMuted, fontSize: fontSize.sm, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.bgSurface },
  strong: { color: colors.textStrong, fontWeight: '600' },
  actions: { gap: spacing.sm }
})
