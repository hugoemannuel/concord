import { useRouter } from 'expo-router'
import { RegisterForm } from '../../src/features/auth/components/RegisterForm'

export default function RegisterRoute() {
  const router = useRouter()
  return (
    <RegisterForm onLogin={() => router.back()} />
  )
}
