import { Children, cloneElement, isValidElement, useEffect, useRef } from 'react'

const SPEED = 18 // px per second: slow enough to read, fast enough to show every option
const RESUME_AFTER = 4000 // ms after the last touch before it drifts again

// A row of chips that drifts slowly sideways so every option comes into view without scrolling.
// Touching, hovering or focusing it pauses the drift; swiping still works. The row is rendered
// twice so it loops seamlessly; the copy is hidden from screen readers and keyboard focus.
export default function ChipRail({ children, label, paused = false }) {
  const ref = useRef(null)
  const hold = useRef(0)
  const hover = useRef(false)
  const pos = useRef(0)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (reduce || paused) return
    let raf
    let last = performance.now()
    pos.current = el.scrollLeft
    const tick = (t) => {
      const dt = Math.min(64, t - last)
      last = t
      const half = el.firstElementChild?.offsetWidth || 0
      const fits = half <= el.clientWidth
      if (!fits && !hover.current && Date.now() > hold.current) {
        if (Math.abs(el.scrollLeft - pos.current) > 2) pos.current = el.scrollLeft // the user swiped
        pos.current += (SPEED * dt) / 1000
        if (pos.current >= half) pos.current -= half
        el.scrollLeft = pos.current
      } else {
        pos.current = el.scrollLeft
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [paused])

  const pause = () => {
    hold.current = Date.now() + RESUME_AFTER
  }

  return (
    <div
      ref={ref}
      className="chips rail"
      aria-label={label}
      onPointerDown={pause}
      onTouchStart={pause}
      onWheel={pause}
      onFocus={(e) => {
        if (e.target.matches?.(':focus-visible')) hover.current = true
      }}
      onBlur={() => {
        hover.current = false
        pause()
      }}
      onPointerEnter={(e) => {
        if (e.pointerType === 'mouse') hover.current = true
      }}
      onPointerLeave={(e) => {
        if (e.pointerType !== 'mouse') return
        hover.current = false
        pause()
      }}
    >
      <div className="rail-set">{children}</div>
      <div className="rail-set" aria-hidden="true">
        {Children.map(children, (c) => (isValidElement(c) ? cloneElement(c, { tabIndex: -1 }) : c))}
      </div>
    </div>
  )
}
