import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowLeft, Bell, Camera, Link2, QrCode } from 'lucide-react'
import { BrandMark, BrandTitle } from '../../components/Brand'
import { Button } from '../../components/Button'
import { Signature } from '../../components/Signature'
import { QrScanner } from './QrScanner'
import { useAppStore } from '../../stores/appStore'
import { useCustomerStore } from '../../stores/customerStore'
import { normalizeStoreCode, parseStoreCodeInput, readStoreParam } from '../../utils/ids'

export function JoinStore() {
  const joinStore = useCustomerStore((state) => state.joinStore)
  const setScreen = useAppStore((state) => state.setScreen)

  // The shared link already fills the store code; the child only writes a name.
  const [linkedCode] = useState(() => readStoreParam())
  const [code, setCode] = useState(linkedCode ?? '')
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [scannerOpen, setScannerOpen] = useState(false)
  const nameRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (linkedCode) nameRef.current?.focus()
  }, [linkedCode])

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const storeId = parseStoreCodeInput(code)
    if (!storeId) {
      setError('Escribe los 6 caracteres del código de la tienda.')
      return
    }
    const trimmedName = name.trim()
    if (linkedCode && !trimmedName) {
      setError('Escribe tu nombre para que la chef sepa quién eres.')
      nameRef.current?.focus()
      return
    }
    setBusy(true)
    setError(null)
    try {
      await joinStore({
        storeId,
        name: trimmedName || 'Amiguito',
      })
    } catch {
      setError('No pudimos guardar la vinculación. Inténtalo otra vez.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="safe-top mx-auto flex w-full max-w-2xl flex-col items-center justify-center py-3 sm:min-h-[70svh] sm:py-6">
      <BrandMark size="md" className="max-sm:hidden" />
      <div className="mt-3">
        <BrandTitle compact />
      </div>

      <form
        onSubmit={(event) => void submit(event)}
        className="mt-3 w-full rounded-[2rem] border-4 border-white bg-white/85 p-3 shadow-[0_8px_0_var(--color-shade)] sm:mt-5 sm:p-6"
      >
        <h2 className="text-center text-2xl font-black text-berry">
          {linkedCode ? '¡Hola! ¿Cómo te llamas?' : 'Conecta con la tienda'}
        </h2>
        <p className="mt-1 text-center text-sm font-bold text-ink-soft">
          {linkedCode
            ? 'Ya encontramos la tienda. Escribe tu nombre para que la chef sepa quién eres.'
            : 'Pídele a la chef el código de 6 caracteres o escanea su QR.'}
        </p>

        <label htmlFor="join-code" className="mt-4 block text-sm font-black text-ink-soft">
          Código de la tienda
        </label>
        <div className="mt-1 flex gap-2">
          <input
            id="join-code"
            value={code}
            onChange={(event) => setCode(normalizeStoreCode(event.target.value))}
            onPaste={(event) => {
              const text = event.clipboardData.getData('text')
              const parsed = parseStoreCodeInput(text)
              if (parsed) {
                event.preventDefault()
                setCode(parsed)
              }
            }}
            maxLength={6}
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            inputMode="text"
            placeholder="A7K2M9"
            className="min-h-16 min-w-0 flex-1 rounded-2xl border-2 border-blush-deep bg-cream px-3 py-2 text-center text-3xl font-black tracking-[0.3em] text-berry uppercase outline-none placeholder:text-blush-deep focus:border-focus"
          />
          <Button
            variant="lilac"
            size="lg"
            onClick={() => setScannerOpen(true)}
            aria-label="Escanear código QR"
            className="shrink-0"
            icon={<QrCode size={26} />}
          >
            <span className="hidden sm:inline">QR</span>
          </Button>
        </div>

        <div className="mt-3">
          <label htmlFor="join-name" className="block text-sm font-black text-ink-soft">
            Tu nombre
          </label>
          <input
            id="join-name"
            ref={nameRef}
            value={name}
            onChange={(event) => setName(event.target.value.slice(0, 40))}
            placeholder={linkedCode ? 'Escribe tu nombre' : 'Amiguito'}
            autoComplete="given-name"
            className="mt-1 min-h-14 w-full rounded-2xl border-2 border-blush-deep bg-cream px-3 py-2 text-lg font-extrabold outline-none placeholder:text-ink-soft/50 focus:border-focus"
          />
          <p className="mt-2 text-center text-xs font-bold text-ink-soft">
            La tienda te asignará una mesa libre automáticamente.
          </p>
        </div>

        {error && (
          <p className="mt-3 rounded-2xl bg-[#ffe1e1] px-3 py-2 text-center text-sm font-black text-[#8a2f2f]" aria-live="polite">
            {error}
          </p>
        )}

        <div className="mt-4 grid gap-2">
          <Button
            type="submit"
            variant="green"
            size="lg"
            block
            disabled={busy}
            icon={<Bell size={20} />}
          >
            {busy ? 'Conectando…' : 'Conectar con la tienda'}
          </Button>
          <div className="grid grid-cols-2 gap-2">
            <Button
              variant="soft"
              block
              onClick={() => setScannerOpen(true)}
              icon={<Camera size={20} />}
            >
              Escanear QR
            </Button>
            <Button
              variant="ghost"
              block
              onClick={() => setScreen('home')}
              icon={<ArrowLeft size={20} />}
            >
              Volver
            </Button>
          </div>
        </div>

        <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-xs font-bold text-ink-soft">
          <Link2 size={14} />
          {linkedCode
            ? 'El enlace de la tienda ya llenó el código.'
            : 'También puedes abrir el enlace de la tienda: el código se llena solo.'}
        </p>
      </form>

      <Signature className="mt-4" align="end" />

      <QrScanner
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onResult={(storeId) => {
          setCode(storeId)
          setError(null)
          setScannerOpen(false)
        }}
      />
    </div>
  )
}
