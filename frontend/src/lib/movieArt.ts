/**
 * Deterministic movie artwork and metadata.
 *
 * The demo has no poster assets, so every title gets a stable, unique
 * gradient poster plus a plausible certificate, runtime, genre list and
 * tagline derived from its name. Same title, same look — no randomness.
 */

export interface MovieMeta {
  rating: string
  runtime: string
  genres: string[]
  language: string
  tagline: string
  year: string
}

export interface MoviePalette {
  from: string
  to: string
  accent: string
  ink: string
}

const PALETTES: MoviePalette[] = [
  { from: '#1b2340', to: '#4d3b72', accent: '#f0b49f', ink: '#f6f1ff' },
  { from: '#3b1f2b', to: '#7d3b4a', accent: '#f2c879', ink: '#fff5ef' },
  { from: '#12242b', to: '#245a5f', accent: '#cde6a8', ink: '#f1fbfa' },
  { from: '#2a1d3d', to: '#5b3f8c', accent: '#e3a8d4', ink: '#f8f2ff' },
  { from: '#2c2417', to: '#6d4f2a', accent: '#f4d79b', ink: '#fff9ec' },
  { from: '#152a3d', to: '#2f5d7c', accent: '#9fd4ef', ink: '#f2faff' },
]

const GENRE_SETS = [
  ['Action', 'Thriller'],
  ['Drama', 'Romance'],
  ['Sci-Fi', 'Adventure'],
  ['Mystery', 'Crime'],
  ['Comedy', 'Family'],
  ['Fantasy', 'Adventure'],
  ['Horror', 'Mystery'],
]

const RATINGS = ['UA16+', 'UA13+', 'A', 'U']
const TAGS = [
  'Every ending hides a beginning.',
  'Some doors only open at midnight.',
  'The city remembers everything.',
  'One choice. Two futures.',
  'What you cannot see is already here.',
  'No map can lead you home.',
]

function hash(value: string): number {
  let result = 0
  for (let index = 0; index < value.length; index += 1) {
    result = (result * 31 + value.charCodeAt(index)) % 100000
  }
  return result
}

export function movieMeta(name: string): MovieMeta {
  const seed = hash(name)
  const runtimeMinutes = 108 + (seed % 61) // 1h 48m – 2h 48m
  const hours = Math.floor(runtimeMinutes / 60)
  const minutes = runtimeMinutes % 60
  return {
    rating: RATINGS[seed % RATINGS.length],
    runtime: `${hours}h ${minutes.toString().padStart(2, '0')}m`,
    genres: GENRE_SETS[seed % GENRE_SETS.length],
    language: 'English',
    tagline: TAGS[seed % TAGS.length],
    year: '2026',
  }
}

export function moviePalette(name: string): MoviePalette {
  return PALETTES[hash(name) % PALETTES.length]
}
