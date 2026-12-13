import adityaGadhvi from '../assets/posters/aditya-gadhvi.jpg'
import avengersDoomsday from '../assets/posters/avengers-doomsday.jpg'
import coldplay from '../assets/posters/coldplay.jpg'
import comedyStandup from '../assets/posters/comedy-standup.jpg'
import concertGeneric from '../assets/posters/concert-generic.jpg'
import conferenceGeneric from '../assets/posters/conference-generic.jpg'
import dunePartThree from '../assets/posters/dune-part-three.jpg'
import eetha from '../assets/posters/eetha.jpg'
import exhibitionGeneric from '../assets/posters/exhibition-generic.jpg'
import indiaAustraliaT20 from '../assets/posters/india-australia-t20.jpg'
import kapilSharma from '../assets/posters/kapil-sharma.jpg'
import mughalEAazam from '../assets/posters/mughal-e-azam.jpg'
import otherGeneric from '../assets/posters/other-generic.jpg'
import pushpa2 from '../assets/posters/pushpa-2.jpg'
import ramayana from '../assets/posters/ramayana.jpg'
import rannUtsav from '../assets/posters/rann-utsav.jpg'
import sportsGeneric from '../assets/posters/sports-generic.jpg'
import stree2 from '../assets/posters/stree-2.jpg'
import sunidhiChauhan from '../assets/posters/sunidhi-chauhan.jpg'
import zakirKhan from '../assets/posters/zakir-khan.jpg'
import type { EventItem } from '../api/types'

/**
 * Poster artwork for events (see assets/posters/SOURCES.md for credits).
 *
 * Specific named events get their own poster; everything else falls back
 * to a category poster, and unrecognised categories fall back to the
 * generic "other" artwork. Matching is by substring on the normalised
 * event name, so admin-created variants ("Coldplay Ahmedabad", …) still
 * pick up their artist poster.
 */
const SPECIFIC_POSTERS: { match: string; poster: string }[] = [
  { match: 'doomsday', poster: avengersDoomsday },
  { match: 'dune', poster: dunePartThree },
  { match: 'eetha', poster: eetha },
  { match: 'ramayana', poster: ramayana },
  { match: 'sunidhi', poster: sunidhiChauhan },
  { match: 'aditya gadhvi', poster: adityaGadhvi },
  { match: 'aditya gadhavi', poster: adityaGadhvi },
  { match: 'coldplay', poster: coldplay },
  { match: 'kapil sharma', poster: kapilSharma },
  { match: 'zakir', poster: zakirKhan },
  { match: 'pushpa', poster: pushpa2 },
  { match: 'stree', poster: stree2 },
  { match: 'mughal', poster: mughalEAazam },
  { match: 'rann utsav', poster: rannUtsav },
  { match: 'india vs australia', poster: indiaAustraliaT20 },
  { match: 'ind vs aus', poster: indiaAustraliaT20 },
]

const CATEGORY_POSTERS: Record<string, string> = {
  concert: concertGeneric,
  conference: conferenceGeneric,
  comedy: comedyStandup,
  sports: sportsGeneric,
  theatre: otherGeneric,
  festival: otherGeneric,
  exhibition: exhibitionGeneric,
}

export function eventPoster(event: Pick<EventItem, 'name' | 'category'>): string {
  const name = event.name.trim().toLowerCase()
  const specific = SPECIFIC_POSTERS.find((entry) => name.includes(entry.match))
  if (specific) return specific.poster
  return CATEGORY_POSTERS[event.category] ?? otherGeneric
}
