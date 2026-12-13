import { movieMeta, moviePalette } from '../../lib/movieArt'

/**
 * Generated cinematic poster used wherever a movie needs artwork.
 * It stays fully offline: gradients, rings and typography only.
 */
export default function MoviePoster({
  title,
  className = '',
  size = 'detail',
}: {
  title: string
  className?: string
  size?: 'card' | 'detail' | 'thumb'
}) {
  const meta = movieMeta(title)
  const palette = moviePalette(title)
  const compact = size !== 'detail'

  return (
    <div
      className={`relative overflow-hidden ${className}`}
      style={{
        background: `radial-gradient(120% 90% at 15% 10%, ${palette.to} 0%, ${palette.from} 62%, #0d0f1a 100%)`,
        color: palette.ink,
      }}
      aria-hidden="true"
    >
      {/* Abstract key art */}
      <span
        className="absolute -right-1/4 -top-1/4 aspect-square w-3/4 rounded-full border"
        style={{ borderColor: `${palette.accent}55` }}
      />
      <span
        className="absolute -right-[8%] top-[6%] aspect-square w-1/2 rounded-full border"
        style={{ borderColor: `${palette.accent}33` }}
      />
      <span
        className="absolute left-[12%] top-[28%] h-[2px] w-2/3 rotate-[-18deg]"
        style={{ background: `linear-gradient(90deg, transparent, ${palette.accent}aa, transparent)` }}
      />
      <span
        className="absolute bottom-[30%] left-[-15%] aspect-square w-[70%] rounded-full opacity-30 blur-2xl"
        style={{ background: palette.accent }}
      />

      <div className={`relative flex h-full flex-col justify-between ${compact ? 'p-3' : 'p-5'}`}>
        <div className="flex items-start justify-between gap-2">
          <span
            className={`rounded border px-1.5 py-0.5 font-semibold tracking-wide ${
              compact ? 'text-[8px]' : 'text-[10px]'
            }`}
            style={{ borderColor: `${palette.ink}55`, color: palette.ink }}
          >
            {meta.rating}
          </span>
          <span
            className={`uppercase tracking-[0.28em] ${compact ? 'text-[7px]' : 'text-[9px]'}`}
            style={{ color: `${palette.ink}88` }}
          >
            Tixora
          </span>
        </div>

        <div>
          <p
            className={`font-editorial italic leading-[0.95] ${
              compact ? 'text-lg' : 'text-3xl'
            }`}
          >
            {title}
          </p>
          <div
            className={`mt-2 flex items-center gap-2 uppercase tracking-wide ${
              compact ? 'text-[8px]' : 'text-[10px]'
            }`}
            style={{ color: `${palette.ink}aa` }}
          >
            <span>{meta.year}</span>
            <span aria-hidden="true">·</span>
            <span>{meta.genres[0]}</span>
            <span aria-hidden="true">·</span>
            <span>{meta.runtime}</span>
          </div>
        </div>
      </div>
    </div>
  )
}
