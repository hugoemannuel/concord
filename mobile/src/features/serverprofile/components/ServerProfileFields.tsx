import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { Input } from '../../../shared/ui/Input'
import { SettingsBlock } from '../../../shared/ui/SettingsBlock'
import { SwitchRow } from '../../../shared/ui/SwitchRow'
import { MAX_DESCRIPTION, type ProfileDraft } from '../lib/profileDraft'
import { BannerPicker } from './BannerPicker'
import { GamesField } from './GamesField'
import { LockedServerCard } from './ServerCardView'
import { TraitsField } from './TraitsField'

/** Banner, traços, descrição, jogos e a privacidade do perfil do servidor. */
export function ServerProfileFields({ serverId, draft, onChange }: { serverId: string; draft: ProfileDraft; onChange: (patch: Partial<ProfileDraft>) => void }) {
  return (
    <>
      <SettingsBlock title="Banner" hint="Aparece no topo do cartão do servidor. Escolha uma cor pronta, uma cor sua, um degradê ou uma imagem.">
        <BannerPicker serverId={serverId} value={draft.banner} onChange={(banner) => onChange({ banner })} />
      </SettingsBlock>
      <SettingsBlock title="Traços" hint="Até 5, para mostrar os interesses e o jeito do servidor.">
        <TraitsField traits={draft.traits} onChange={(traits) => onChange({ traits })} />
      </SettingsBlock>
      <SettingsBlock title="Descrição" hint="Como o servidor começou? Por que entrar?">
        <Input label="Descrição do servidor" value={draft.description} multiline maxLength={MAX_DESCRIPTION} placeholder="Conte um pouco sobre este servidor." style={styles.description} onChangeText={(description) => onChange({ description })} />
        <Text style={styles.count}>
          {draft.description.length} de {MAX_DESCRIPTION}
        </Text>
      </SettingsBlock>
      <SettingsBlock title="Jogos" hint="O que o servidor joga?">
        <GamesField serverId={serverId} selected={draft.games} onChange={(games) => onChange({ games })} />
      </SettingsBlock>
      <View style={styles.private}>
        <SwitchRow
          title="Perfil privado"
          description="Ligado, só os membros e quem tem um convite veem o perfil. Para os outros, inclusive quem clica na tag, aparece apenas “Servidor privado”."
          value={draft.private}
          onChange={(value) => onChange({ private: value })}
        />
        {draft.private ? <LockedServerCard /> : null}
      </View>
    </>
  )
}

const styles = StyleSheet.create({
  description: { minHeight: 90, textAlignVertical: 'top', paddingVertical: spacing.sm },
  count: { color: colors.textMuted, fontSize: fontSize.xs, textAlign: 'right' },
  private: { gap: spacing.md }
})
