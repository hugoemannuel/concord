import { Ionicons } from '@expo/vector-icons'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, radius, spacing } from '../../../shared/theme/tokens'
import type { MyBet, Palpite } from '../api/palpites'
import { DEFAULT_EXCESS, myOutlook } from '../lib/excedente'
import { EXCESS_TITLE, excessChoices } from '../lib/resumo'
import { usePalpitesStore } from '../store/palpitesStore'
import { parte } from './partes'

/**
 * 1 contra 1 desbalanceado, para quem está no lado mais pesado: aceitar a diferença (o padrão: sem escolha até os
 * palpites fecharem, aceitou) ou retirar o excedente, cada um com a consequência em números.
 */
export function PalpiteExcessChoice({ palpite, my, busy }: { palpite: Palpite; my: MyBet; busy: boolean }) {
  const value = my.excess ?? DEFAULT_EXCESS
  const choices = excessChoices(myOutlook(palpite, my.option, 0, 'withdraw'), myOutlook(palpite, my.option, 0, 'keep'))
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={EXCESS_TITLE} style={parte.stack}>
      <Text style={parte.strong}>{EXCESS_TITLE}</Text>
      {choices.map((c) => {
        const checked = c.value === value
        return (
          <Pressable
            key={c.value}
            accessibilityRole="radio"
            accessibilityLabel={`${c.title}. ${c.text}`}
            accessibilityState={{ checked, disabled: busy }}
            disabled={busy || checked}
            onPress={() => void usePalpitesStore.getState().setExcess(palpite.id, c.value)}
            style={[styles.choice, checked && styles.checked]}
          >
            <Ionicons name={checked ? 'radio-button-on' : 'radio-button-off'} size={20} color={checked ? colors.brand : colors.textMuted} />
            <View style={styles.texts}>
              <Text style={parte.strong}>{c.title}</Text>
              <Text style={parte.muted}>{c.text}</Text>
            </View>
          </Pressable>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  choice: { minHeight: 56, flexDirection: 'row', gap: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderNormal, backgroundColor: colors.bgSurface, padding: spacing.md },
  checked: { borderColor: colors.brand, backgroundColor: colors.bgAccent },
  texts: { flex: 1, gap: 2 }
})
