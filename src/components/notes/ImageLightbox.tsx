import { Minus, Plus, X } from 'lucide-react'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

interface Props {
  src: string
  alt: string
  width?: number
  height?: number
  caption?: ReactNode
  onClose: () => void
}

const ZOOM_STEPS = [1, 1.5, 2, 3, 4]

/**
 * Enlarged image in an accessible modal: Escape / button / backdrop closes, focus is trapped and restored.
 * Zoom (buttons, +/- keys); when zoomed the image can be panned by scrolling, touch or mouse drag.
 * The image keeps its own (white) background in dark mode and is never cropped.
 */
export function ImageLightbox({ src, alt, width, height, caption, onClose }: Props) {
  const titleId = useId()
  const dialogRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const drag = useRef<{ x: number; y: number; left: number; top: number } | null>(null)
  const [zoomIdx, setZoomIdx] = useState(0)
  const zoom = ZOOM_STEPS[zoomIdx]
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
      } else if (e.key === '+' || e.key === '=') {
        setZoomIdx((i) => Math.min(ZOOM_STEPS.length - 1, i + 1))
      } else if (e.key === '-') {
        setZoomIdx((i) => Math.max(0, i - 1))
      } else if (e.key === 'Tab') {
        // Keep focus inside the dialog (cycle over its enabled buttons).
        const items = [...(dialogRef.current?.querySelectorAll<HTMLElement>('button:not([disabled])') ?? [])]
        if (!items.length) return
        const i = items.indexOf(document.activeElement as HTMLElement)
        e.preventDefault()
        const next = e.shiftKey ? (i <= 0 ? items.length - 1 : i - 1) : i === -1 || i === items.length - 1 ? 0 : i + 1
        items[next].focus()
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

  const btn =
    'inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-white/10 px-3 text-sm font-medium hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-white disabled:opacity-40'

  return createPortal(
    <div
      className="anim-fade fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-3 sm:p-6"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby={titleId} className="anim-pop flex max-h-full w-full max-w-6xl flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-white">
          <h2 id={titleId} className="min-w-0 flex-1 truncate text-sm font-semibold">
            Zväčšený obrázok: {alt}
          </h2>
          <div className="flex items-center gap-1.5">
            <button type="button" className={btn} onClick={() => setZoomIdx((i) => Math.max(0, i - 1))} disabled={zoomIdx === 0} aria-label="Oddialiť">
              <Minus aria-hidden className="h-5 w-5" />
            </button>
            <button type="button" className={`${btn} tabular-nums`} onClick={() => setZoomIdx(0)} aria-label={`Priblíženie ${Math.round(zoom * 100)} %, obnoviť`}>
              {Math.round(zoom * 100)} %
            </button>
            <button
              type="button"
              className={btn}
              onClick={() => setZoomIdx((i) => Math.min(ZOOM_STEPS.length - 1, i + 1))}
              disabled={zoomIdx === ZOOM_STEPS.length - 1}
              aria-label="Priblížiť"
            >
              <Plus aria-hidden className="h-5 w-5" />
            </button>
            <button ref={closeRef} type="button" onClick={onClose} className={btn}>
              <X aria-hidden className="h-5 w-5" /> Zavrieť
            </button>
          </div>
        </div>
        <div
          ref={scrollRef}
          className={`min-h-0 overflow-auto overscroll-contain rounded-lg bg-white p-2 ${zoom > 1 ? 'cursor-grab active:cursor-grabbing' : ''}`}
          onPointerDown={(e) => {
            if (zoom === 1 || e.pointerType !== 'mouse' || !scrollRef.current) return
            drag.current = { x: e.clientX, y: e.clientY, left: scrollRef.current.scrollLeft, top: scrollRef.current.scrollTop }
            e.preventDefault()
          }}
          onPointerMove={(e) => {
            const d = drag.current
            if (!d || !scrollRef.current) return
            scrollRef.current.scrollLeft = d.left - (e.clientX - d.x)
            scrollRef.current.scrollTop = d.top - (e.clientY - d.y)
          }}
          onPointerUp={() => (drag.current = null)}
          onPointerLeave={() => (drag.current = null)}
        >
          <img
            src={src}
            alt={alt}
            width={width}
            height={height}
            draggable={false}
            style={zoom > 1 ? { width: `${zoom * 100}%`, maxWidth: 'none', maxHeight: 'none' } : undefined}
            className={zoom > 1 ? 'block h-auto select-none' : 'mx-auto block h-auto max-h-[74dvh] w-auto max-w-full object-contain select-none'}
          />
        </div>
        {caption && <div className="text-sm text-slate-200">{caption}</div>}
      </div>
    </div>,
    document.body,
  )
}
