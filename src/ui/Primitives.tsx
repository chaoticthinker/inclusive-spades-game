import { useEffect, useLayoutEffect, useRef } from 'react'
import type { ButtonHTMLAttributes, KeyboardEvent, ReactNode } from 'react'

export function Button({ secondary = false, className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { secondary?: boolean }) {
  return <button type="button" className={`ui-button ${secondary ? 'ui-secondary' : ''} ${className}`} {...props} />
}

export function Panel({ title, id, children }: { title: string; id: string; children: ReactNode }) {
  return <section className="ui-panel" aria-labelledby={id}><h2 id={id}>{title}</h2>{children}</section>
}

export function Dialog({ title, description, children, onClose, restoreFocusTo }: { title: string; description?: string; children: ReactNode; onClose: () => void; restoreFocusTo?: HTMLElement }) {
  const root = useRef<HTMLDivElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const opener = useRef<Element | null>(null)
  useLayoutEffect(() => {
    opener.current = restoreFocusTo ?? document.activeElement
    heading.current?.focus()
  }, [restoreFocusTo])
  // Passive cleanup runs after the shell's inert attribute is removed. Restoring
  // in layout cleanup can silently fail in real browsers while the shell is inert.
  useEffect(() => () => {
    const target = opener.current
    if (target instanceof HTMLElement && target.isConnected) target.focus()
    else {
      const hand = document.querySelector<HTMLElement>('[data-hand-heading]')
      const fallback = hand ?? document.querySelector<HTMLElement>('[data-stage-heading]')
      fallback?.focus()
    }
  }, [])
  function trapFocus(event: KeyboardEvent) {
    if (event.key === 'Escape') { event.preventDefault(); onClose(); return }
    if (event.key !== 'Tab') return
    const controls = Array.from(root.current?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select:not(:disabled), a[href], [tabindex="0"]') ?? [])
      .sort((a, b) => a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1)
    if (!controls.length) { event.preventDefault(); return }
    const first = controls[0], last = controls[controls.length - 1]
    if (event.shiftKey && (document.activeElement === first || document.activeElement === heading.current)) {
      event.preventDefault(); last.focus()
    } else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
  }
  return <div className="dialog-scrim"><div ref={root} className="ui-dialog ui-panel" role="dialog" aria-modal="true" aria-labelledby="dialog-heading" onKeyDown={trapFocus}>
    <h2 ref={heading} id="dialog-heading" tabIndex={-1} aria-describedby={description ? 'dialog-description' : undefined}>{title}</h2>
    {description && <p id="dialog-description">{description}</p>}
    {children}
    <Button secondary onClick={onClose}>Close {title}</Button>
  </div></div>
}
