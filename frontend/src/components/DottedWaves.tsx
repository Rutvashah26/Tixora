import { useEffect, useRef } from 'react'

type Rgb = readonly [number, number, number]

const DEFAULT_TROUGH: Rgb = [174, 156, 200]
const DEFAULT_CREST: Rgb = [94, 74, 130]

interface DottedWavesProps {
  className?: string
  /** Spacing between dots, in CSS px. */
  gap?: number
  /** How far (in CSS px) a dot rises at a wave crest. */
  amplitude?: number
  /** Animation speed multiplier. */
  speed?: number
  /** Base dot radius at mid-wave, in CSS px. */
  dotRadius?: number
  /** Dot colour where the wave is lowest. */
  troughColor?: Rgb
  /** Dot colour where the wave is highest. */
  crestColor?: Rgb
}

/**
 * A grid of dots rising and falling in rolling waves, drawn on canvas.
 * Two travelling sine waves are summed per dot, so crests roll across the
 * grid and interfere like real water. Dot colour blends from the trough
 * colour to the crest colour as the wave passes. Decorative only:
 * aria-hidden and pointer-events-none. Honours prefers-reduced-motion
 * (draws one static frame) and pauses while hidden or off-screen.
 */
export default function DottedWaves({
  className = '',
  gap = 24,
  amplitude = 11,
  speed = 0.9,
  dotRadius = 1.9,
  troughColor = DEFAULT_TROUGH,
  crestColor = DEFAULT_CREST,
}: DottedWavesProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const reduced =
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

    let raf = 0
    let playing = false
    let inView = true
    let elapsed = 0
    let last = 0

    const draw = (t: number) => {
      const width = canvas.clientWidth
      const height = canvas.clientHeight
      if (width === 0 || height === 0) return
      ctx.clearRect(0, 0, width, height)
      for (let gy = gap / 2; gy < height; gy += gap) {
        for (let gx = gap / 2; gx < width; gx += gap) {
          const wave =
            Math.sin(gx * 0.012 + t * 1.6 + gy * 0.006) * 0.62 +
            Math.sin(gy * 0.02 - t * 1.1 + gx * 0.004) * 0.38
          const rise = (wave + 1) / 2 // 0 at trough, 1 at crest
          const r = Math.round(troughColor[0] + (crestColor[0] - troughColor[0]) * rise)
          const g = Math.round(troughColor[1] + (crestColor[1] - troughColor[1]) * rise)
          const b = Math.round(troughColor[2] + (crestColor[2] - troughColor[2]) * rise)
          ctx.fillStyle = `rgba(${r},${g},${b},${(0.1 + rise * 0.36).toFixed(3)})`
          ctx.beginPath()
          ctx.arc(gx, gy - wave * amplitude, dotRadius * (0.65 + rise * 0.7), 0, Math.PI * 2)
          ctx.fill()
        }
      }
    }

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.round(canvas.clientWidth * dpr)
      canvas.height = Math.round(canvas.clientHeight * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      if (reduced) draw(1.2)
    }

    const frame = (now: number) => {
      const dt = Math.min(now - last, 100) / 1000
      last = now
      elapsed += dt * speed
      draw(elapsed)
      raf = requestAnimationFrame(frame)
    }
    const play = () => {
      if (playing || reduced || typeof requestAnimationFrame !== 'function') return
      playing = true
      last = performance.now()
      raf = requestAnimationFrame(frame)
    }
    const pause = () => {
      if (!playing) return
      playing = false
      cancelAnimationFrame(raf)
    }

    resize()

    let observer: IntersectionObserver | undefined
    if (typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        (entries) => {
          inView = entries[0]?.isIntersecting ?? true
          if (inView && !document.hidden) play()
          else pause()
        },
        { threshold: 0 },
      )
      observer.observe(canvas)
    } else if (typeof ResizeObserver !== 'undefined') {
      // No IntersectionObserver (very old/jsdom): fall back to resize only.
      inView = true
    }

    let resizeObserver: ResizeObserver | undefined
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(resize)
      resizeObserver.observe(canvas)
    } else {
      window.addEventListener('resize', resize)
    }

    const onVisibility = () => {
      if (document.hidden) pause()
      else if (inView) play()
    }
    document.addEventListener('visibilitychange', onVisibility)

    if (!reduced) {
      if (typeof requestAnimationFrame === 'function') play()
      else draw(1.2)
    }

    return () => {
      pause()
      observer?.disconnect()
      resizeObserver?.disconnect()
      window.removeEventListener('resize', resize)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [gap, amplitude, speed, dotRadius, troughColor, crestColor])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
    />
  )
}
