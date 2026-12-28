import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { colors, MIN_TOUCH, radius, spacing } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { ModalSheet } from '../../../../shared/ui/ModalSheet'
import { EmojiPickerSheet } from '../../../chat/components/EmojiPickerSheet'
import { messageToken } from '../../../emojis/lib/customEmojiSections'
import type { RuleButton } from '../../api/rules'
import { LINK, withTarget } from '../../lib/buttons'
import type { FieldErrors } from '../../lib/problems'
import { ChoiceField } from '../fields/ChoiceField'
import { TextField } from '../fields/TextField'

const STYLES: { style: RuleButton['style']; name: string; color: string }[] = [
  { style: 1, name: 'Principal', color: colors.brand },
  { style: 2, name: 'Neutro', color: colors.bgAccent },
  { style: 3, name: 'Verde', color: colors.greenStrong },
  { style: 4, name: 'Vermelho', color: colors.redStrong }
]

/** A cor do tema, neutra, verde ou vermelha. */
function StylePicker({ value, onPick }: { value: number; onPick: (style: RuleButton['style']) => void }) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Cor do botão" style={styles.colors}>
      {STYLES.map(({ style, name, color }) => (
        <Pressable key={style} accessibilityRole="radio" accessibilityLabel={name} accessibilityState={{ checked: value === style }} onPress={() => onPick(style)} style={[styles.color, { backgroundColor: color }, value === style && styles.chosen]} />
      ))}
    </View>
  )
}

/** O que acontece ao tocar: abrir um site ou disparar uma regra. */
function ButtonTarget({ button, error, onChange }: { button: RuleButton; error?: string; onChange: (button: RuleButton) => void }) {
  const isLink = button.style === LINK
  return (
    <>
      <ChoiceField
        label="Quando tocarem nele"
        hint={isLink ? undefined : 'Depois de salvar, você escolhe o que o bot faz quando tocarem.'}
        value={isLink ? 'link' : 'regra'}
        options={[
          { value: 'regra', label: 'O bot faz alguma coisa' },
          { value: 'link', label: 'Abre um site' }
        ]}
        onChange={(target) => onChange(withTarget(button, target))}
      />
      {isLink ? (
        <TextField label="Endereço do site" keyboardType="url" autoCapitalize="none" autoCorrect={false} value={button.url ?? ''} maxLength={2048} error={error} onChange={(url) => onChange({ ...button, url })} />
      ) : (
        <StylePicker value={button.style} onPick={(style) => onChange({ ...button, style })} />
      )}
    </>
  )
}

interface ButtonEditorProps {
  button: RuleButton
  index: number
  serverId?: string
  errors: FieldErrors
  onChange: (button: RuleButton) => void
  onRemove: () => void
  onClose: () => void
}

/** Um botão da mensagem: texto, emoji, cor e o que ele faz. */
export function ButtonEditor({ button, index, serverId, errors, onChange, onRemove, onClose }: ButtonEditorProps) {
  const [picking, setPicking] = useState(false)
  return (
    <ModalSheet title={`Botão ${index + 1}`} onClose={onClose}>
      <TextField label={`Texto do botão ${index + 1}`} value={button.label ?? ''} maxLength={80} error={errors.label} onChange={(label) => onChange({ ...button, label })} />
      <Button title={button.emoji ? 'Trocar o emoji do botão' : 'Pôr um emoji no botão'} variant="secondary" onPress={() => setPicking(true)} />
      {button.emoji ? <Button title="Tirar o emoji" variant="secondary" onPress={() => onChange({ ...button, emoji: undefined })} /> : null}
      <ButtonTarget button={button} error={errors.url} onChange={onChange} />
      <Button title={`Tirar o botão ${index + 1}`} variant="danger" onPress={onRemove} />
      {picking ? <EmojiPickerSheet title="Escolher emoji" serverId={serverId} allowExternal customToken={messageToken} onSelect={(emoji) => onChange({ ...button, emoji })} onClose={() => setPicking(false)} /> : null}
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  colors: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  color: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: radius.md, borderWidth: 2, borderColor: 'transparent' },
  chosen: { borderColor: colors.textStrong }
})
