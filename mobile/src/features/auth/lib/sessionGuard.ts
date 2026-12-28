import { useAuthStore } from '../store/authStore'

let epoch = 0
// Sair (ou a sessão vencer) fecha a sessão de agora; renovar o token não mexe no status.
useAuthStore.subscribe((state, prev) => {
  if (prev.status === 'signedIn' && state.status !== 'signedIn') epoch += 1
})

/**
 * Marca a sessão de agora; a função devolvida diz se ela ainda é a mesma.
 * Use antes de uma requisição para descartar a resposta que chega depois de sair ou trocar de conta (como no desktop).
 */
export function sessionGuard(): () => boolean {
  const mine = epoch
  return () => epoch === mine
}
