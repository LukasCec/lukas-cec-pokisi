import { X } from 'lucide-react'
import { useEffect, useId, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

interface Props {
  src: string
  alt: string
  width: number
  height: number
  caption?: ReactNode
  onClose: () => void
}

/** Enlarged image in an accessible modal: Escape / button / backdrop closes, focus is trapped and restored. */
export function ImageLightbox({ src, alt, width, height, caption, onClose }: Props) {
  const titleId = useId()
  const closeRef = useRef<HTMLButtonElement>(null)
  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  })

  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null
    closeRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onCloseRef.current()
      }
      if (e.key === 'Tab') {
        // The close button is the only focusable control.
        e.preventDefault()
        closeRef.current?.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
      if (prev && document.contains(prev)) prev.focus()
    }
  }, [])

  return createPortal(
    <div
      className="anim-fade fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-3 sm:p-6"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div role="dialog" aria-modal="true" aria-labelledby={titleId} className="anim-pop flex max-h-full w-full max-w-6xl flex-col gap-2">
        <div className="flex items-center justify-between gap-2 text-white">
          <h2 id={titleId} className="min-w-0 truncate text-sm font-semibold">
            Zväčšený obrázok: {alt}
          </h2>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg bg-white/10 px-3 text-sm font-medium hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-white"
          >
            <X aria-hidden className="h-5 w-5" /> Zavrieť
          </button>
        </div>
        <div className="min-h-0 overflow-auto rounded-lg bg-white p-2">
          <img src={src} alt={alt} width={width} height={height} className="mx-auto h-auto max-h-[78dvh] w-auto max-w-full object-contain" />
        </div>
        {caption && <div className="text-sm text-slate-200">{caption}</div>}
      </div>
    </div>,
    document.body,
  )
}
