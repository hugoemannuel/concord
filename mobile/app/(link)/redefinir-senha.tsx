import { useLocalSearchParams, useRouter } from 'expo-router'
import { useState } from 'react'
import { ForgotPasswordForm } from '../../src/features/auth/components/ForgotPasswordForm'
import { ResetPasswordForm } from '../../src/features/auth/components/ResetPasswordForm'
import { resetMyPassword } from '../../src/features/settings/lib/resetMyPassword'

export default function ResetPasswordRoute() {
  const router = useRouter()
  const { token } = useLocalSearchParams<{ token?: string }>()
  const [asking, setAsking] = useState(false)
  const leave = (): void => router.replace('/')
  if (asking) return <ForgotPasswordForm onBack={leave} />
  return <ResetPasswordForm token={token ?? ''} onSave={(code, password) => resetMyPassword(code, password).then(leave)} onAskNewLink={() => setAsking(true)} />
}
