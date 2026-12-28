import { useState, type ReactNode } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing, veil } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { Input } from '../../../shared/ui/Input'
import type { ApoioView } from '../api/apoio'
import { AMOUNTS_CENTS, blockedLabel, formatBRL, parseAmount } from '../lib/apoio'
import { ApoioRanking } from './ApoioRanking'
import { ClosesIn, CoracaoHero } from './CoracaoHero'

interface Props {
  view: ApoioView
  busy: boolean
  error: string | null
  onDonate(amountCents: number): void
}

/** Valor do botão: inteiro sem centavos ("R$ 25"). */
const chipLabel = (cents: number): string => formatBRL(cents).replace(',00', '')

function Chip({ pressed, onPress, children }: { pressed: boolean; onPress(): void; children: ReactNode }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: pressed }}
      onPress={onPress}
      style={({ pressed: down }) => [styles.chip, pressed && styles.chipOn, down && styles.down]}
    >
      <Text style={[styles.chipText, pressed && styles.chipTextOn]}>{children}</Text>
    </Pressable>
  )
}

function AmountForm({ view, busy, error, onDonate }: Props) {
  const [picked, setPicked] = useState<number | 'other'>(2500)
  const [other, setOther] = useState('')
  const cents = picked === 'other' ? parseAmount(other) : picked
  const blocked = view.can_donate ? null : (blockedLabel(view.blocked) ?? 'A campanha não está aberta.')
  return (
    <>
      <View accessibilityRole="radiogroup" accessibilityLabel="Valor do apoio" style={styles.chips}>
        {AMOUNTS_CENTS.map((v) => (
          <Chip key={v} pressed={picked === v} onPress={() => setPicked(v)}>
            {chipLabel(v)}
          </Chip>
        ))}
        <Chip pressed={picked === 'other'} onPress={() => setPicked('other')}>
          Outro
        </Chip>
      </View>
      {picked === 'other' ? (
        <Input
          label="Valor (de R$ 2 a R$ 1.000)"
          keyboardType="decimal-pad"
          autoFocus
          placeholder="R$ 30,00"
          value={other}
          onChangeText={setOther}
          error={other && cents === null ? 'Escolha um valor entre R$ 2 e R$ 1.000.' : null}
        />
      ) : null}
      <Button title={blocked ?? 'Apoiar com Pix'} variant="support" loading={busy} disabled={Boolean(blocked) || !cents} onPress={() => cents && !blocked && onDonate(cents)} />
      {error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}
      <Text style={styles.small}>Ninguém vê quanto você deu, só a posição</Text>
    </>
  )
}

/** Primeiro passo: por que apoiar, o valor, o botão e o ranking. */
export function ApoioAmountStep(props: Props) {
  const { open, ends_at } = props.view
  return (
    <View style={styles.step}>
      <CoracaoHero label="Top 10 ganha · edição única" corner={open && ends_at ? <ClosesIn endsAt={ends_at} /> : null} />
      <View style={styles.header}>
        <Text accessibilityRole="header" style={styles.title}>
          Ajude a Salinha a se tornar real
        </Text>
        <Text style={styles.text}>
          A Salinha é feita por pouca gente, no tempo livre. Seu apoio vai para quem faz a Salinha: manter tudo no ar e ter tempo para criar o que vem por aí.
        </Text>
      </View>
      {open ? <AmountForm {...props} /> : null}
      <ApoioRanking view={props.view} />
    </View>
  )
}

const styles = StyleSheet.create({
  step: { gap: spacing.lg },
  header: { alignItems: 'center', gap: spacing.sm },
  title: { color: colors.textStrong, fontSize: fontSize.lg, fontWeight: '700', textAlign: 'center' },
  text: { color: colors.textMuted, fontSize: fontSize.sm, textAlign: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: { flexGrow: 1, flexBasis: '30%', minHeight: MIN_TOUCH, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: veil(0.05) },
  chipOn: { borderColor: colors.yellow, backgroundColor: 'rgba(240,178,50,0.15)' },
  down: { opacity: 0.7 },
  chipText: { color: colors.textNormal, fontSize: fontSize.sm, fontWeight: '600' },
  chipTextOn: { color: colors.textStrong },
  error: { color: colors.textDanger, fontSize: fontSize.sm, textAlign: 'center' },
  small: { color: colors.textMuted, fontSize: fontSize.xs, textAlign: 'center' }
})
