import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { LoadFailed } from '../../../shared/ui/LoadFailed'
import { OptionList } from '../../servers/components/editor/OptionList'
import { inviteLink } from '../../servers/lib/inviteLink'
import type { InviteLink, InviteLinkOptions } from '../api/inviteLinks'
import { useInviteLinks } from '../hooks/useInviteLinks'
import { useSavedInviteName } from '../hooks/useInviteName'
import { DEFAULT_INVITE_OPTIONS, EXPIRY_OPTIONS, USES_OPTIONS } from '../lib/inviteOptions'
import { ActiveInviteList } from './ActiveInviteList'
import { LinkField } from './LinkField'

/** Validade, limite de usos e o botão de criar. */
function TimedInviteForm({ onCreate }: { onCreate: (options: InviteLinkOptions) => Promise<unknown> }) {
  const [options, setOptions] = useState<InviteLinkOptions>(DEFAULT_INVITE_OPTIONS)
  const [creating, setCreating] = useState(false)
  const create = async (): Promise<void> => {
    setCreating(true)
    await onCreate(options)
    setCreating(false)
  }
  return (
    <>
      <OptionList chips label="Vence em" value={options.expires_in} options={EXPIRY_OPTIONS} onChange={(expires_in: number) => setOptions((o) => ({ ...o, expires_in }))} />
      <OptionList chips label="Limite de usos" value={options.max_uses} options={USES_OPTIONS} onChange={(max_uses: number) => setOptions((o) => ({ ...o, max_uses }))} />
      <Button title="Criar link" variant="contrast" loading={creating} onPress={() => void create()} />
    </>
  )
}

/** O formulário, o link que acabou de sair e os meus que ainda valem. */
function TimedInvitePanel({ serverId }: { serverId: string }) {
  const { links, failed, now, reload, create, revoke } = useInviteLinks(serverId, true)
  // Mostrado direto, sem depender da lista: ela filtra pelo relógio do aparelho.
  const [created, setCreated] = useState<InviteLink | null>(null)
  const revokeAndHide = async (linkId: string): Promise<void> => {
    if ((await revoke(linkId)) && created?.id === linkId) setCreated(null)
  }
  return (
    <View style={styles.box}>
      <Text style={styles.text}>Um link à parte, que para de funcionar sozinho. O link de cima continua valendo.</Text>
      <TimedInviteForm onCreate={(options) => create(options).then((link) => link && setCreated(link))} />
      {created ? <LinkField label="Link com validade" link={inviteLink(created.code)} /> : null}
      {failed ? <LoadFailed text="Não foi possível carregar os seus links ativos." onRetry={reload} /> : null}
      {links?.length ? (
        <>
          <Text style={styles.title}>Seus links ativos — {links.length}</Text>
          <ActiveInviteList links={links} now={now} showCreator={false} onRevoke={revokeAndHide} />
        </>
      ) : null}
    </View>
  )
}

/** "Criar link com validade", no fim do convite: abre o formulário no lugar do botão. */
export function TimedInviteBox({ serverId }: { serverId: string }) {
  const [open, setOpen] = useState(false)
  if (!open) return <Button title="Criar link com validade" variant="secondary" onPress={() => setOpen(true)} />
  return <TimedInvitePanel serverId={serverId} />
}

/** O link próprio na folha de convidar; sem ele, nada aparece. */
export function ServerNameLink({ serverId }: { serverId: string }) {
  const name = useSavedInviteName(serverId).saved?.name
  if (!name) return null
  return (
    <View style={styles.own}>
      <Text style={styles.title}>Link próprio do servidor</Text>
      <LinkField label="Link próprio do servidor" link={inviteLink(name)} />
    </View>
  )
}

const styles = StyleSheet.create({
  box: { gap: spacing.md, padding: spacing.lg, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderSubtle },
  own: { gap: spacing.sm },
  title: { color: colors.textSecondary, fontSize: fontSize.sm, fontWeight: '700' },
  text: { color: colors.textMuted, fontSize: fontSize.sm }
})
