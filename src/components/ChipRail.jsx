import { Children, cloneElement, isValidElement, useEffect, useRef, useState } from 'react'

const SPEED = 18 // px per second: slow enough to read, fast enough to show every option
const RESUME_AFTER = 4000 // ms after the last touch before it drifts again

// A row of chips that drifts slowly sideways so every option comes into view without scrolling.
// Touching, hovering or focusing it pauses the drift; swiping still works. The row is rendered
// twice so it loops seamlessly; the copy is hidden from screen readers and keyboard focus.
export default function ChipRail({ children, label, paused = false, axis = 'x', className = 'chips rail', speed = SPEED }) {
  const Y = axis === 'y'
  const ref = useRef(null)
  const hold = useRef(0)
  const hover = useRef(false)
  const pos = useRef(0)
  const [loop, setLoop] = useState(false)

  // Only loop (render the copy) when the items don't all fit.
  useEffect(() => {
    const el = ref.current
    const first = el?.firstElementChild
    if (!el || !first) return
    const measure = () => setLoop(Y ? first.offsetHeight > el.clientHeight + 2 : first.offsetWidth > el.clientWidth + 2)
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    ro.observe(first)
    return () => ro.disconnect()
  }, [Y])

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (reduce || paused || !loop) return
    let raf
    let last = performance.now()
    const get = () => (Y ? el.scrollTop : el.scrollLeft)
    const set = (v) => (Y ? (el.scrollTop = v) : (el.scrollLeft = v))
    pos.current = get()
    const tick = (t) => {
      const dt = Math.min(64, t - last)
      last = t
      const half = (Y ? el.firstElementChild?.offsetHeight : el.firstElementChild?.offsetWidth) || 0
      const fits = half <= (Y ? el.clientHeight : el.clientWidth)
      if (!fits && !hover.current && Date.now() > hold.current) {
        if (Math.abs(get() - pos.current) > 2) pos.current = get() // the user swiped
        pos.current += (speed * dt) / 1000
        if (pos.current >= half) pos.current -= half
        set(pos.current)
      } else {
        pos.current = get()
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [paused, Y, speed, loop])

  const pause = () => {
    hold.current = Date.now() + RESUME_AFTER
  }

  return (
    <div
      ref={ref}
      className={className}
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
      {loop && (
        <div className="rail-set" aria-hidden="true">
          {Children.map(children, (c) => (isValidElement(c) ? cloneElement(c, { tabIndex: -1 }) : c))}
        </div>
      )}
    </div>
  )
}
