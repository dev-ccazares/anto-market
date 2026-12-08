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

export async function shareStoreLink(storeId: string): Promise<'shared' | 'copied' | 'cancelled' | 'failed'> {
  const url = storeUrl(storeId)
  if (typeof navigator.share === 'function') {
    try {
      // Share a single link item, including for the native sheet's Copy action.
      await navigator.share({ url })
      return 'shared'
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled'
      return 'failed'
    }
  }
  return (await copyText(url)) ? 'copied' : 'failed'
}
