import { useLocalSearchParams, useRouter } from 'expo-router'
import { NoticeScreen } from '../../../src/features/moderacao/components/NoticeScreen'

// O link do aviso do time (docs/adr/0132).
export default function NoticeRoute() {
  const router = useRouter()
  const { id } = useLocalSearchParams<{ id: string }>()
  return <NoticeScreen id={id} onClose={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
}
