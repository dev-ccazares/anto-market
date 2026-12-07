import { storeUrl } from './ids'

export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    // Fall through to the legacy path.
  }
  try {
    const area = document.createElement('textarea')
    area.value = text
    area.setAttribute('readonly', '')
    area.style.position = 'fixed'
    area.style.opacity = '0'
    document.body.appendChild(area)
    area.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(area)
    return ok
  } catch {
    return false
  }
}

export async function shareStoreLink(
  storeId: string,
  storeName: string,
): Promise<'shared' | 'copied' | 'cancelled' | 'failed'> {
  const url = storeUrl(storeId)
  const data: ShareData = {
    title: `${storeName} · Anto Market`,
    text: `¡Juega conmigo en ${storeName}! Mi código es ${storeId}`,
    url,
  }
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share(data)
      return 'shared'
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled'
    }
  }
  return (await copyText(url)) ? 'copied' : 'failed'
}
