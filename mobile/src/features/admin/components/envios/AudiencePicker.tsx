import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../../shared/theme/tokens'
import { Avatar } from '../../../../shared/ui/Avatar'
import { IconButton } from '../../../../shared/ui/IconButton'
import { ChipsField, SearchField } from '../../../team/components/kit/Fields'
import type { ComunicadoAccount } from '../../api/envios/comunicados'
import { useAccountSearch } from '../../hooks/envios/useAccountSearch'
import type { ComunicadoAudience } from '../../lib/envios/comunicado'

const nameOf = (a: ComunicadoAccount): string => a.display_name || a.username

interface AudiencePickerProps {
  audience: ComunicadoAudience
  /** Quantas contas "todas" alcança; null enquanto carrega. */
  accounts: number | null
  picked: ComunicadoAccount[]
  onAudience: (audience: ComunicadoAudience) => void
  onPick: (account: ComunicadoAccount) => void
  onUnpick: (id: string) => void
}

function Found({ account, onPick }: { account: ComunicadoAccount; onPick: (account: ComunicadoAccount) => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${nameOf(account)}, @${account.username}`} onPress={() => onPick(account)} style={styles.found}>
      <Avatar name={nameOf(account)} uri={account.avatar_url} size={28} />
      <Text style={styles.name}>{nameOf(account)}</Text>
      <Text style={styles.username}>@{account.username}</Text>
    </Pressable>
  )
}

/** Quem já foi escolhido e a busca por nome ou usuário. */
function PeoplePicker({ picked, onPick, onUnpick }: Pick<AudiencePickerProps, 'picked' | 'onPick' | 'onUnpick'>) {
  const { query, setQuery, results, loading } = useAccountSearch()
  const found = results.filter((a) => !picked.some((p) => p.id === a.id))
  return (
    <View style={styles.people}>
      <View accessibilityLabel="Pessoas escolhidas" style={styles.picked}>
        {picked.map((a) => (
          <View key={a.id} style={styles.chip}>
            <Text style={styles.name}>{nameOf(a)}</Text>
            <IconButton icon="close" label={`Tirar ${nameOf(a)}`} onPress={() => onUnpick(a.id)} />
          </View>
        ))}
      </View>
      <SearchField value={query} onChange={setQuery} placeholder="Nome ou usuário" />
      {loading ? <ActivityIndicator color={colors.textMuted} /> : found.map((a) => <Found key={a.id} account={a} onPick={onPick} />)}
    </View>
  )
}

/** Para quem vai: todas as contas ou algumas pessoas escolhidas pela busca. */
export function AudiencePicker({ audience, accounts, onAudience, ...people }: AudiencePickerProps) {
  return (
    <>
      <ChipsField
        legend="3. Para quem"
        options={[
          { value: 'all' as const, label: accounts === null ? 'Todas as contas' : `Todas as contas (${accounts})` },
          { value: 'list' as const, label: 'Algumas pessoas' }
        ]}
        selected={[audience]}
        onToggle={onAudience}
      />
      {audience === 'list' ? <PeoplePicker {...people} /> : null}
    </>
  )
}

const styles = StyleSheet.create({
  people: { gap: spacing.sm },
  picked: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  chip: { flexDirection: 'row', alignItems: 'center', paddingLeft: spacing.md, borderRadius: radius.pill, backgroundColor: colors.bgAccent },
  found: { minHeight: MIN_TOUCH, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.sm },
  name: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600' },
  username: { color: colors.textMuted, fontSize: fontSize.sm }
})
