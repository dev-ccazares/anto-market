import { useEffect, useState } from 'react'
import { CircleAlert, Copy, Share2 } from 'lucide-react'
import { Button } from '../../components/Button'
import { CopyButton } from '../../components/CopyButton'
import { useToastStore } from '../../stores/toastStore'
import { shareStoreLink } from '../../utils/share'
import { storeUrl } from '../../utils/ids'

interface StoreQRProps {
  storeId: string
  storeName: string
}

export function StoreQR({ storeId, storeName }: StoreQRProps) {
  const [dataUrl, setDataUrl] = useState<string | null>(null)

  // The QR is regenerated only when the permanent Store ID changes.
  useEffect(() => {
    let cancelled = false
    // oxlint-disable-next-line react/set-state-in-effect
    setDataUrl(null)
    void (async () => {
      // QR generation is only needed in the adult share tab, so keep the
      // encoder out of the initial bundle.
      const { default: QRCode } = await import('qrcode')
      const url = await QRCode.toDataURL(storeUrl(storeId), {
        width: 720,
        margin: 1,
        errorCorrectionLevel: 'M',
        color: { dark: '#57364e', light: '#ffffff' },
      })
      if (!cancelled) setDataUrl(url)
    })().catch(() => {
      if (!cancelled) setDataUrl(null)
    })
    return () => {
      cancelled = true
    }
  }, [storeId])

  const share = async () => {
    const result = await shareStoreLink(storeId)
    const { showToast } = useToastStore.getState()
    if (result === 'shared') showToast('¡Enlace compartido!', <Share2 size={18} />)
    if (result === 'copied') showToast('Enlace copiado para compartir.', <Copy size={18} />)
    if (result === 'failed') {
      showToast('No se pudo compartir. Prueba con «Copiar enlace».', <CircleAlert size={18} />)
    }
  }

  return (
    <div className="flex flex-col items-center gap-3 text-center">
      <div className="rounded-[1.75rem] border-4 border-blush bg-white p-3 shadow-[0_6px_0_var(--color-shade)]">
        {dataUrl ? (
          <img
            src={dataUrl}
            alt={`Código QR para conectarse a ${storeName}`}
            className="size-56 rounded-2xl sm:size-64"
          />
        ) : (
          <div className="grid size-56 place-items-center rounded-2xl bg-cream text-sm font-bold text-ink-soft sm:size-64">
            Preparando QR…
          </div>
        )}
      </div>
      <p className="text-sm font-bold text-ink-soft">
        Escanéalo con la cámara del celular o comparte el enlace.
      </p>
      <p className="rounded-2xl bg-butter px-4 py-2 text-3xl font-black tracking-[0.35em] text-berry">
        {storeId}
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        <CopyButton
          text={storeUrl(storeId)}
          successMessage="¡Enlace copiado!"
          errorMessage="No se pudo copiar. Escribe el código."
        >
          Copiar enlace
        </CopyButton>
        <Button variant="green" size="sm" onClick={() => void share()} icon={<Share2 size={18} />}>
          Compartir
        </Button>
      </div>
    </div>
  )
}
