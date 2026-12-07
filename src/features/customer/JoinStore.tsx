import { useState, type FormEvent } from 'react'
import { ArrowLeft, Camera, Link2, QrCode } from 'lucide-react'
import { BrandMark, BrandTitle } from '../../components/Brand'
import { Button } from '../../components/Button'
import { QrScanner } from './QrScanner'
import { useAppStore } from '../../stores/appStore'
import { useCustomerStore } from '../../stores/customerStore'
import { normalizeStoreCode, parseStoreCodeInput } from '../../utils/ids'

export function JoinStore() {
  const joinStore = useCustomerStore((state) => state.joinStore)
  const setScreen = useAppStore((state) => state.setScreen)

  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const [table, setTable] = useState(1)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [scannerOpen, setScannerOpen] = useState(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const storeId = parseStoreCodeInput(code)
    if (!storeId) {
      setError('Escribe los 6 caracteres del código de la tienda.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      await joinStore({
        storeId,
        name: name.trim() || 'Amiguito',
        table: Number(table) || 1,
      })
    } catch {
      setError('No pudimos guardar la vinculación. Inténtalo otra vez.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto flex min-h-[70svh] w-full max-w-2xl flex-col items-center justify-center py-6">
      <BrandMark size="md" />
      <div className="mt-3">
        <BrandTitle compact />
      </div>

      <form
        onSubmit={(event) => void submit(event)}
        className="mt-5 w-full rounded-[2rem] border-4 border-white bg-white/85 p-4 shadow-[0_8px_0_#eed8d0] sm:p-6"
      >
        <h2 className="text-center text-2xl font-black text-berry">Conecta con la tienda</h2>
        <p className="mt-1 text-center text-sm font-bold text-ink-soft">
          Pídele a la chef Anto el código de 6 caracteres o escanea su QR.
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
            className="min-h-16 min-w-0 flex-1 rounded-2xl border-2 border-blush-deep bg-cream px-3 py-2 text-center text-3xl font-black tracking-[0.3em] text-berry uppercase outline-none placeholder:text-blush-deep focus:border-[#8c54bd]"
          />
          <Button
            variant="lilac"
            size="lg"
            onClick={() => setScannerOpen(true)}
            aria-label="Escanear código QR"
            className="shrink-0"
          >
            <QrCode size={26} />
            <span className="hidden sm:inline">QR</span>
          </Button>
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_120px]">
          <div>
            <label htmlFor="join-name" className="block text-sm font-black text-ink-soft">
              Tu nombre
            </label>
            <input
              id="join-name"
              value={name}
              onChange={(event) => setName(event.target.value.slice(0, 40))}
              placeholder="Amiguito"
              autoComplete="given-name"
              className="mt-1 min-h-14 w-full rounded-2xl border-2 border-blush-deep bg-cream px-3 py-2 text-lg font-extrabold outline-none placeholder:text-ink-soft/50 focus:border-[#8c54bd]"
            />
          </div>
          <div>
            <label htmlFor="join-table" className="block text-sm font-black text-ink-soft">
              Mesa
            </label>
            <input
              id="join-table"
              type="number"
              min={1}
              max={99}
              value={table}
              onChange={(event) => setTable(Number(event.target.value) || 1)}
              className="mt-1 min-h-14 w-full rounded-2xl border-2 border-blush-deep bg-cream px-3 py-2 text-center text-lg font-extrabold outline-none focus:border-[#8c54bd]"
            />
          </div>
        </div>

        {error && (
          <p className="mt-3 rounded-2xl bg-[#ffe1e1] px-3 py-2 text-center text-sm font-black text-[#8a2f2f]" aria-live="polite">
            {error}
          </p>
        )}

        <div className="mt-4 grid gap-2">
          <Button type="submit" variant="green" size="lg" block disabled={busy}>
            {busy ? 'Conectando…' : '🛎️ Conectar con la tienda'}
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
          También puedes abrir el enlace de la tienda y conectarte automáticamente.
        </p>
      </form>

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
