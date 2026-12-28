import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { copyText } from '../../../shared/lib/copyText'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { SelectField } from '../../../shared/ui/SelectField'
import { LinkText } from '../../chat/components/markdown/LinkText'
import { setupGuides, type GuideStep } from '../lib/setupGuides'

function Step({ step, number }: { step: GuideStep; number: number }) {
  const { text, link, code } = step
  return (
    <View style={styles.step}>
      <Text style={styles.number}>{number}.</Text>
      <View style={styles.stepBody}>
        <Text style={styles.text}>
          {text}
          {link ? ' ' : null}
          {link ? <LinkText href={link}>{link.replace('https://', '')}</LinkText> : null}
        </Text>
        {code ? (
          <View style={styles.code}>
            <Text selectable style={styles.codeText}>
              {code}
            </Text>
            <Button title="Copiar" variant="secondary" onPress={() => void copyText(code, 'Copiado.')} />
          </View>
        ) : null}
      </View>
    </View>
  )
}

/** Passo a passo para ligar a Salinha em cada programa. */
export function SetupGuide({ mcpUrl }: { mcpUrl: string }) {
  const guides = setupGuides(mcpUrl)
  const [active, setActive] = useState(guides[0].id)
  const guide = guides.find((g) => g.id === active) ?? guides[0]
  return (
    <View style={styles.guide}>
      <SelectField label="Programas" options={guides.map((g) => ({ value: g.id, label: g.label }))} value={guide.id} onChange={setActive} />
      {guide.steps.map((step, i) => (
        <Step key={step.text} step={step} number={i + 1} />
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  guide: { gap: spacing.md },
  step: { flexDirection: 'row', gap: spacing.sm },
  number: { minWidth: 20, color: colors.textMuted, fontSize: fontSize.sm, lineHeight: 20 },
  stepBody: { flex: 1, minWidth: 0, gap: spacing.sm },
  text: { color: colors.textNormal, fontSize: fontSize.sm, lineHeight: 20 },
  code: { gap: spacing.md, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.bgInput },
  codeText: { color: colors.textStrong, fontFamily: 'monospace', fontSize: fontSize.sm }
})
