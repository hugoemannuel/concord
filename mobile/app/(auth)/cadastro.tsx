import { useRouter } from 'expo-router'
import { RegisterForm } from '../../src/features/auth/components/RegisterForm'
import { useGoBack } from '../../src/shared/hooks/useGoBack'

export default function RegisterRoute() {
  const router = useRouter()
  const goBack = useGoBack()
  return (
    <RegisterForm onLogin={goBack} />
  )
}
