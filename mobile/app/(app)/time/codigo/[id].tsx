import { useLocalSearchParams } from 'expo-router'
import { PluginCodeView } from '../../../../src/features/plugins/components/review/PluginCodeView'
import { TeamPage } from '../../../../src/features/team/components/TeamPage'

export default function TeamPluginCodeRoute() {
  const { id, versao } = useLocalSearchParams<{ id: string; versao?: string }>()
  return (
    <TeamPage title="Código">
      <PluginCodeView id={id} version={Number(versao ?? 1)} />
    </TeamPage>
  )
}
