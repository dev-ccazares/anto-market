import { useEffect, useState } from 'react'
import { subscribePwa } from '../services/pwa/register'

export function usePwaUpdate(): { needRefresh: boolean; offlineReady: boolean } {
  const [needRefresh, setNeedRefresh] = useState(false)
  const [offlineReady, setOfflineReady] = useState(false)

  useEffect(() => {
    return subscribePwa((event) => {
      if (event.type === 'need-refresh') setNeedRefresh(true)
      if (event.type === 'offline-ready') setOfflineReady(true)
    })
  }, [])

  return { needRefresh, offlineReady }
}
