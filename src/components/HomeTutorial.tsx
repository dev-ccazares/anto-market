import { useRef, useState } from 'react'
import { CirclePlay } from 'lucide-react'
import tutorialUrl from '../assets/como-jugar.mp4'
import { Button } from './Button'
import { Modal } from './Modal'

export function HomeTutorial() {
  const [open, setOpen] = useState(false)
  const [videoFailed, setVideoFailed] = useState(false)
  const trigger = useRef<HTMLDivElement>(null)

  return (
    <div ref={trigger}>
      <Button
        size="sm"
        variant="lilac"
        icon={<CirclePlay size={18} aria-hidden="true" />}
        aria-haspopup="dialog"
        onClick={() => {
          setVideoFailed(false)
          setOpen(true)
        }}
      >
        Cómo jugar
      </Button>
      <Modal
        open={open}
        size="sm"
        title="Cómo jugar"
        onClose={() => {
          setOpen(false)
          trigger.current?.querySelector('button')?.focus()
        }}
      >
        <p className="mb-3 text-sm font-bold text-ink-soft">
          De la cocina a la mesa en 35 segundos. Sigue los pasos en pantalla, sin sonido.
        </p>
        {videoFailed ? (
          <p role="status" className="mb-3 text-sm text-ink">
            El video no está disponible ahora. Aquí tienes los pasos para jugar.
          </p>
        ) : (
          <video
            controls
            playsInline
            preload="metadata"
            width={800}
            height={800}
            className="mx-auto block max-h-[55svh] w-full rounded-2xl bg-cream object-contain"
            aria-label="Video tutorial: cómo invitar, pedir y cobrar en Anto Market"
            src={tutorialUrl}
            onError={() => setVideoFailed(true)}
          />
        )}
        <details key={String(videoFailed)} open={videoFailed || undefined} className="mt-3 text-sm text-ink">
          <summary className="cursor-pointer py-2 font-black text-berry">Leer los pasos</summary>
          <ol className="list-decimal space-y-1 pl-5">
            <li>Abre «Tienda» y toca «Invita a un cliente».</li>
            <li>En otro celular, escanea el QR o abre el enlace. Escribe tu nombre y conecta.</li>
            <li>Elige una delicia, ajusta la cantidad y toca «Enviar mi pedido».</li>
            <li>En la tienda, escucha el pedido y toca los productos para prepararlo.</li>
            <li>Toca «Cobrar», marca el dinero recibido y termina con «¡Pedido listo!».</li>
          </ol>
        </details>
      </Modal>
    </div>
  )
}
