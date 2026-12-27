import { RefreshCw } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { cx } from '../../components/cx.ts'

const TRIGGER = 72
const MAX = 110

/** Deslizar hacia abajo desde arriba, con el dedo. */
export function PullToRefresh({ busy, onRefresh }: { busy: boolean; onRefresh: () => void }) {
  const [pull, setPull] = useState(0)
  const latest = useRef({ busy, onRefresh })
  useEffect(() => { latest.current = { busy, onRefresh } })

  useEffect(() => {
    // El navegador tiene su propio gesto, que recargaría toda la página.
    const root = document.documentElement
    root.style.overscrollBehaviorY = 'none'
    let from: { x: number; y: number } | null = null
    let distance = 0

    const move = (next: number) => { distance = next; setPull(next) }
    const onStart = (event: TouchEvent) => {
      const touch = event.touches[0]!
      const blocked = latest.current.busy || event.touches.length > 1 || document.querySelector('dialog[open]')
      from = !blocked && window.scrollY <= 0 ? { x: touch.clientX, y: touch.clientY } : null
    }
    const onMove = (event: TouchEvent) => {
      if (!from) return
      const touch = event.touches[0]!
      const dy = touch.clientY - from.y
      // Un gesto de lado es para las categorías; uno hacia arriba es scroll normal.
      if (distance === 0 && Math.abs(touch.clientX - from.x) > Math.abs(dy)) from = null
      else if (dy > 0 && window.scrollY <= 0) move(Math.min(MAX, dy * 0.5))
      else if (distance) move(0)
    }
    const onEnd = () => {
      if (distance >= TRIGGER) latest.current.onRefresh()
      from = null
      if (distance) move(0)
    }
    window.addEventListener('touchstart', onStart, { passive: true })
    window.addEventListener('touchmove', onMove, { passive: true })
    window.addEventListener('touchend', onEnd)
    window.addEventListener('touchcancel', onEnd)
    return () => {
      root.style.overscrollBehaviorY = ''
      window.removeEventListener('touchstart', onStart)
      window.removeEventListener('touchmove', onMove)
      window.removeEventListener('touchend', onEnd)
      window.removeEventListener('touchcancel', onEnd)
    }
  }, [])

  const offset = pull || (busy ? TRIGGER : 0)
  if (!offset) return null
  return (
    <div
      aria-hidden
      className={cx('pointer-events-none fixed inset-x-0 top-0 z-40 flex justify-center md:hidden', !pull && 'transition-transform duration-200')}
      style={{ transform: `translateY(${offset}px)` }}
    >
      <span className="grid size-11 place-items-center rounded-full border border-linea bg-elevado text-acento shadow-md">
        <RefreshCw
          className={cx('size-5', busy && !pull && 'animate-spin')}
          style={pull ? { transform: `rotate(${(pull / TRIGGER) * 270}deg)`, opacity: Math.min(1, pull / TRIGGER) } : undefined}
        />
      </span>
    </div>
  )
}
