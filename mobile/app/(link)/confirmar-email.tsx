import { useLocalSearchParams, useRouter } from 'expo-router'
import { VerifyEmailScreen } from '../../src/features/auth/components/VerifyEmailScreen'

export default function VerifyEmailRoute() {
  const router = useRouter()
  const { token } = useLocalSearchParams<{ token?: string }>()
  return <VerifyEmailScreen token={token ?? ''} onDone={() => router.replace('/')} />
}
