import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../../shared/theme/tokens'
import { ModalSheet } from '../../../../shared/ui/ModalSheet'
import { TextLink } from '../../../../shared/ui/TextLink'
import { GLOSSARY, type Term } from '../../lib/glossary'

export interface TermLabel {
  label: string
  term: Term
}

/** A explicação de cada número da tela, numa folha só (no computador é o "i" ao lado de cada um). */
export function TermsHelp({ terms }: { terms: readonly TermLabel[] }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <TextLink title="O que é cada número" onPress={() => setOpen(true)} />
      {open ? (
        <ModalSheet title="O que é cada número" onClose={() => setOpen(false)}>
          {terms.map(({ label, term }) => (
            <View key={label} style={styles.term}>
              <Text style={styles.label}>{label}</Text>
              <Text style={styles.text}>{GLOSSARY[term]}</Text>
            </View>
          ))}
        </ModalSheet>
      ) : null}
    </>
  )
}

const styles = StyleSheet.create({
  term: { gap: 2, paddingBottom: spacing.sm },
  label: { color: colors.textStrong, fontSize: fontSize.md, fontWeight: '600' },
  text: { color: colors.textSecondary, fontSize: fontSize.sm, lineHeight: 20 }
})
