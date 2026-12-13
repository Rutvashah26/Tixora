/**
 * Deterministic movie metadata.
 *
 * Every title gets a plausible certificate, runtime, genre list and
 * tagline derived from its name. Same title, same metadata — no randomness.
 */

export interface MovieMeta {
  rating: string
  runtime: string
  genres: string[]
  language: string
  tagline: string
  year: string
}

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
