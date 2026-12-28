import { useRouter } from 'expo-router'
import { ForgotPasswordForm } from '../../src/features/auth/components/ForgotPasswordForm'
import { useGoBack } from '../../src/shared/hooks/useGoBack'

export default function ForgotPasswordRoute() {
  const router = useRouter()
  const goBack = useGoBack()
  return (
    <ForgotPasswordForm onBack={goBack} />
  )
}
