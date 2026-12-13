import { useRouter } from 'expo-router'
import { LoginForm } from '../../src/features/auth/components/LoginForm'

export default function LoginRoute() {
  const router = useRouter()
  return (
    <LoginForm
      onRegister={() => router.push('/cadastro')}
      onForgotPassword={() => router.push('/recuperar-senha')}
    />
  )
}
