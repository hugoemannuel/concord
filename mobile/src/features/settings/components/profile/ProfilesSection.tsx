import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { spacing } from '../../../../shared/theme/tokens'
import { SelectField } from '../../../../shared/ui/SelectField'
import { MemberProfileEditor } from '../../../memberProfiles/components/MemberProfileEditor'
import { SavedProfilesPanel } from '../../../savedProfiles/components/SavedProfilesPanel'
import { MyServerTagPicker } from '../../../serverprofile/components/MyServerTagPicker'
import { useServersStore } from '../../../servers/store/serversStore'
import { TypingStylePicker } from '../../../typingStyle/components/TypingStylePicker'
import { useProfileApply } from '../../hooks/useProfileApply'
import { ProfileEditorBody } from './ProfileEditorBody'

const GLOBAL = ''

function GlobalProfile() {
  const editing = useProfileApply()
  return (
    <>
      <ProfileEditorBody editing={editing} />
      <MyServerTagPicker />
      <SavedProfilesPanel />
      <TypingStylePicker />
    </>
  )
}

/** Configurações → Perfis: o perfil global (com a tag e os perfis salvos) ou o de um servidor. */
export function ProfilesSection({ initialServerId }: { initialServerId?: string }) {
  const servers = useServersStore((s) => s.servers)
  const [scope, setScope] = useState(initialServerId ?? GLOBAL)
  const server = servers.find((s) => s.id === scope)
  return (
    <View style={styles.section}>
      {servers.length > 0 ? <SelectField label="Qual perfil editar" options={[{ value: GLOBAL, label: 'Perfil global' }, ...servers.map((s) => ({ value: s.id, label: s.name }))]} value={server?.id ?? GLOBAL} onChange={setScope} /> : null}
      {server ? <MemberProfileEditor key={server.id} serverId={server.id} serverName={server.name} /> : <GlobalProfile />}
    </View>
  )
}

const styles = StyleSheet.create({ section: { gap: spacing.xl } })
