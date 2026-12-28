import { useLocalSearchParams, useRouter } from 'expo-router'
import { NoticeScreen } from '../../../src/features/moderacao/components/NoticeScreen'
import { useGoBack } from '../../../src/shared/hooks/useGoBack'

// O link do aviso do time (docs/adr/0132).
export default function NoticeRoute() {
  const router = useRouter()
  const goBack = useGoBack()
  const { id } = useLocalSearchParams<{ id: string }>()
  return <NoticeScreen id={id} onClose={goBack} />
}
