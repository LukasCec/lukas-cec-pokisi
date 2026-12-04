import type { ReactNode } from 'react'

/**
 * Animated collapsible region (CSS grid 0fr → 1fr). Content stays mounted but is
 * `inert` while closed, so it is neither focusable nor read by screen readers.
 */
export function Collapse({ open, id, children, className = '' }: { open: boolean; id?: string; children: ReactNode; className?: string }) {
  return (
    <div id={id} className={`collapsible ${className}`} data-open={open} inert={!open} aria-hidden={!open}>
      <div className="collapsible-inner">{children}</div>
    </div>
  )
}
