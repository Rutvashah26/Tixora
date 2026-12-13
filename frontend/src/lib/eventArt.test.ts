import { describe, expect, it } from 'vitest'
import { eventPoster } from './eventArt'
import avengersDoomsday from '../assets/posters/avengers-doomsday.jpg'
import coldplay from '../assets/posters/coldplay.jpg'
import comedyStandup from '../assets/posters/comedy-standup.jpg'
import concertGeneric from '../assets/posters/concert-generic.jpg'
import conferenceGeneric from '../assets/posters/conference-generic.jpg'
import dunePartThree from '../assets/posters/dune-part-three.jpg'
import exhibitionGeneric from '../assets/posters/exhibition-generic.jpg'
import indiaAustraliaT20 from '../assets/posters/india-australia-t20.jpg'
import kapilSharma from '../assets/posters/kapil-sharma.jpg'
import otherGeneric from '../assets/posters/other-generic.jpg'
import pushpa2 from '../assets/posters/pushpa-2.jpg'
import sportsGeneric from '../assets/posters/sports-generic.jpg'
import stree2 from '../assets/posters/stree-2.jpg'
import sunidhiChauhan from '../assets/posters/sunidhi-chauhan.jpg'
import zakirKhan from '../assets/posters/zakir-khan.jpg'
import type { EventItem } from '../api/types'

describe('eventPoster', () => {
  it('gives specific movies their own posters', () => {
    expect(eventPoster({ name: 'Avengers: Doomsday', category: 'theatre' })).toBe(
      avengersDoomsday,
    )
    expect(eventPoster({ name: 'Dune: Part Three', category: 'theatre' })).toBe(dunePartThree)
    expect(eventPoster({ name: 'Eetha', category: 'theatre' })).not.toBe(otherGeneric)
    expect(eventPoster({ name: 'Ramayana', category: 'theatre' })).not.toBe(otherGeneric)
    expect(eventPoster({ name: 'Pushpa 2: The Rule', category: 'theatre' })).toBe(pushpa2)
    expect(eventPoster({ name: 'Stree 2', category: 'theatre' })).toBe(stree2)
  })

  it('gives named artists their own posters regardless of category wording', () => {
    expect(eventPoster({ name: 'Sunidhi Chauhan Live', category: 'concert' })).toBe(
      sunidhiChauhan,
    )
    expect(eventPoster({ name: 'Coldplay — Music of the Spheres', category: 'concert' })).toBe(
      coldplay,
    )
    expect(eventPoster({ name: 'Aditya Gadhvi Live', category: 'concert' })).not.toBe(
      concertGeneric,
    )
    expect(eventPoster({ name: 'Kapil Sharma Live', category: 'comedy' })).toBe(kapilSharma)
    expect(eventPoster({ name: 'Zakir Khan — Stand-Up Special', category: 'comedy' })).toBe(
      zakirKhan,
    )
    expect(eventPoster({ name: 'India vs Australia T20', category: 'sports' })).toBe(
      indiaAustraliaT20,
    )
  })

  it('falls back to a category poster for other events', () => {
    expect(eventPoster({ name: 'Indie Night', category: 'concert' })).toBe(concertGeneric)
    expect(eventPoster({ name: 'India AI Summit', category: 'conference' })).toBe(
      conferenceGeneric,
    )
    expect(eventPoster({ name: 'Comedy Club Night', category: 'comedy' })).toBe(comedyStandup)
    expect(eventPoster({ name: 'Champions Cup Semi-Final', category: 'sports' })).toBe(
      sportsGeneric,
    )
  })

  it('uses the generic other poster for festival, exhibition and unknown categories', () => {
    expect(eventPoster({ name: 'Harbour Lights Festival', category: 'festival' })).toBe(
      otherGeneric,
    )
    expect(eventPoster({ name: 'Design Expo', category: 'exhibition' })).toBe(exhibitionGeneric)
    expect(
      eventPoster({ name: 'Mystery Event', category: 'workshop' as EventItem['category'] }),
    ).toBe(otherGeneric)
  })
})
