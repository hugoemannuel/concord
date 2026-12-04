import { Ionicons } from '@expo/vector-icons'
import { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { showToast } from '../../../shared/store/toastStore'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import { useConversationsStore } from '../../chat/store/conversationsStore'
import { setDisappearing } from '../api/disappearing'
import { chooseDisappearing } from '../lib/chooseDisappearing'
import { bannerText, DISAPPEARING_OPTIONS, shortLabel, type DisappearingSeconds } from '../lib/disappearing'

/** Salva o prazo e relê as conversas (o servidor também avisa com conversation:update). */
async function saveDisappearing(conversationId: string, seconds: DisappearingSeconds | null): Promise<void> {
  await setDisappearing(conversationId, seconds)
  await useConversationsStore.getState().load()
}

function Option({ label, checked, onPress }: { label: string; checked: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ checked }} accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.option, pressed && styles.pressed]}>
      <Text style={[styles.optionText, checked && styles.optionOn]}>{label}</Text>
      <View style={[styles.radio, checked && styles.radioOn]}>{checked ? <Ionicons name="checkmark" size={12} color={colors.white} /> : null}</View>
    </Pressable>
  )
}

/** Relógio do cabeçalho da conversa: abre as opções do prazo (folha de baixo, como o web no celular); ligado, mostra o prazo curto. */
export function DisappearingButton({ conversationId, current }: { conversationId: string; current: DisappearingSeconds | null }) {
  const [open, setOpen] = useState(false)
  const choose = (seconds: DisappearingSeconds | null): void => {
    setOpen(false)
    void chooseDisappearing({ set: saveDisappearing, onError: (text) => showToast(text, 'error') }, conversationId, current, seconds)
  }
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Mensagens temporárias"
        accessibilityHint={current ? bannerText(current) : undefined}
        onPress={() => setOpen(true)}
        style={({ pressed }) => [styles.button, pressed && styles.pressed]}
      >
        <Ionicons name="time-outline" size={22} color={current ? colors.textBrand : colors.interactiveNormal} />
        {current ? <Text style={styles.short}>{shortLabel(current)}</Text> : null}
      </Pressable>
      {open ? (
        <ModalSheet title="Mensagens temporárias" onClose={() => setOpen(false)}>
          <View accessibilityRole="radiogroup">
            {DISAPPEARING_OPTIONS.map((o) => (
              <Option key={o.label} label={o.label} checked={o.seconds === current} onPress={() => choose(o.seconds)} />
            ))}
          </View>
        </ModalSheet>
      ) : null}
    </>
  )
}

const styles = StyleSheet.create({
  button: { minWidth: MIN_TOUCH, height: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingHorizontal: spacing.xs, borderRadius: radius.md },
  pressed: { backgroundColor: colors.bgAccent },
  short: { color: colors.textBrand, fontSize: fontSize.xs, fontWeight: '600' },
  option: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.md, borderRadius: radius.md },
  optionText: { color: colors.textSecondary, fontSize: fontSize.md, fontWeight: '500' },
  optionOn: { color: colors.textStrong },
  radio: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: colors.borderSubtle, alignItems: 'center', justifyContent: 'center' },
  radioOn: { borderColor: colors.brand, backgroundColor: colors.brand }
})
