import { useEffect, useState } from 'react'
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native'
import { ApiError } from '../../../shared/api/client'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { Input } from '../../../shared/ui/Input'
import { MenuItem } from '../../../shared/ui/MenuItem'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import { deleteRiotAccount, fetchRiotAccount, saveRiotAccount, type RiotAccountView } from '../api/riot'
import { DEFAULT_PLATFORM, errorMessage, platformLabel } from '../lib/riot'

/** Texto que a Riot exige em produto que usa a API dela. */
export const RIOT_NOTICE =
  'A Salinha não é endossada pela Riot Games e não reflete as opiniões da Riot Games nem de ninguém oficialmente envolvido na produção ou no gerenciamento das propriedades da Riot Games. Riot Games e todas as propriedades associadas são marcas comerciais ou marcas registradas da Riot Games, Inc.'

const codeOf = (err: unknown): string | undefined => (err instanceof ApiError ? err.code : undefined)

function RegionPicker({ platforms, value, onChange }: { platforms: string[]; value: string; onChange: (p: string) => void }) {
  const [open, setOpen] = useState(false)
  return (
    <View style={styles.field}>
      <Text style={styles.label}>Região</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={`Região: ${platformLabel(value)}`} onPress={() => setOpen(true)} style={styles.select}>
        <Text style={styles.selectText}>{platformLabel(value)}</Text>
      </Pressable>
      {open ? (
        <ModalSheet title="Região" onClose={() => setOpen(false)}>
          {platforms.map((p) => (
            <MenuItem
              key={p}
              label={platformLabel(p)}
              icon={p === value ? 'checkmark-circle' : 'ellipse-outline'}
              tone={p === value ? 'brand' : undefined}
              onPress={() => {
                onChange(p)
                setOpen(false)
              }}
            />
          ))}
        </ModalSheet>
      ) : null}
    </View>
  )
}

function Panel({ view, onChange }: { view: RiotAccountView; onChange: (v: RiotAccountView) => void }) {
  const [riotId, setRiotId] = useState(view.riot_id)
  const [platform, setPlatform] = useState(view.platform || DEFAULT_PLATFORM)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const run = (action: () => Promise<RiotAccountView>): void => {
    setBusy(true)
    setError(null)
    action()
      .then(onChange)
      .catch((err: unknown) => setError(errorMessage(codeOf(err))))
      .finally(() => setBusy(false))
  }
  return (
    <View style={styles.body}>
      <Text style={styles.heading}>League of Legends</Text>
      <Text style={styles.text}>Informe seu Riot ID para o resultado dos palpites sair sozinho no League of Legends.</Text>
      {view.linked ? (
        <Text style={styles.linked}>
          Conta vinculada: <Text style={styles.strong}>{view.riot_id}</Text> ({platformLabel(view.platform)})
        </Text>
      ) : null}
      <Input label="Riot ID (nome#tag)" value={riotId} onChangeText={setRiotId} autoCapitalize="none" autoCorrect={false} error={error} />
      <RegionPicker platforms={view.platforms} value={platform} onChange={setPlatform} />
      <Button title="Salvar" onPress={() => run(() => saveRiotAccount(riotId, platform))} loading={busy} disabled={busy} />
      {view.linked ? <Button title="Desvincular" variant="secondary" onPress={() => run(deleteRiotAccount)} disabled={busy} /> : null}
      <Text style={styles.notice}>{RIOT_NOTICE}</Text>
    </View>
  )
}

/** Configurações → Contas de jogo (só com a chave da Riot no servidor; sem ela a seção nem aparece). */
export function GameAccountsSection() {
  const [view, setView] = useState<RiotAccountView | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    fetchRiotAccount()
      .then(setView)
      .catch(() => setFailed(true))
  }, [])
  if (failed) return <Text style={styles.text}>Não foi possível carregar. Tente de novo em instantes.</Text>
  if (!view) return <ActivityIndicator color={colors.textMuted} />
  if (!view.enabled) return <Text style={styles.text}>A integração com a Riot está desligada no momento.</Text>
  // Vinculou ou desvinculou: o formulário recomeça com o que o servidor guardou.
  return <Panel key={`${view.linked}:${view.riot_id}:${view.platform}`} view={view} onChange={setView} />
}

const styles = StyleSheet.create({
  body: { gap: spacing.md },
  heading: { color: colors.textMuted, fontSize: fontSize.sm, fontWeight: '600' },
  text: { color: colors.textNormal, fontSize: fontSize.sm },
  linked: { color: colors.textMuted, fontSize: fontSize.sm, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.bgSurface },
  strong: { color: colors.textStrong, fontWeight: '600' },
  field: { gap: spacing.xs },
  label: { color: colors.textMuted, fontSize: fontSize.sm, fontWeight: '500' },
  select: { minHeight: MIN_TOUCH, justifyContent: 'center', paddingHorizontal: spacing.md, borderRadius: radius.md, backgroundColor: colors.bgSurface },
  selectText: { color: colors.textStrong, fontSize: fontSize.md },
  notice: { color: colors.textFaint, fontSize: fontSize.xs }
})
