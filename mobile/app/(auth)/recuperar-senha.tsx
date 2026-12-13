import { useRouter } from 'expo-router'
import { ForgotPasswordForm } from '../../src/features/auth/components/ForgotPasswordForm'

export default function ForgotPasswordRoute() {
  const router = useRouter()
  return (
    <ForgotPasswordForm onBack={() => router.back()} />
  )
}
