import { useRouter } from 'expo-router'
import { useEffect } from 'react'
import { useGoBack } from '../../../shared/hooks/useGoBack'
import { showToast } from '../../../shared/store/toastStore'
import { openServerLink } from '../lib/serverLink'

/** Troca esta tela de passagem pela do link: a sala, a inicial no servidor ou, sem acesso, a de antes. */
export function useServerLink(serverId: string, channelId?: string, topicId?: string): void {
  const router = useRouter()
  const goBack = useGoBack()
  useEffect(() => {
    let open = true
    void openServerLink({ serverId, channelId, topicId }).then((target) => {
      if (!open) return
      if ('notice' in target && target.notice) showToast(target.notice, 'error')
      if ('route' in target) router.replace(target.route as never)
      else if ('home' in target) router.dismissTo('/')
      else goBack()
    })
    return () => {
      open = false
    }
  }, [serverId, channelId, topicId, router, goBack])
}
