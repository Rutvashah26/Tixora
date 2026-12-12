import { describe, expect, it } from 'vitest'
import { seatTemplateFor, SEAT_TEMPLATES } from './seatTemplates'
import type { Category } from '../api/types'

function seatsFor(category: Category): string[] {
  return seatTemplateFor(category).sections.flatMap((section) => section.seats)
}

describe('seat templates', () => {
  it('provides a template for every event category', () => {
    expect(Object.keys(SEAT_TEMPLATES).sort()).toEqual([
      'concert',
      'conference',
      'sports',
      'theatre',
    ])
  })

  it('lays out theatre rows A-F with twelve seats each', () => {
    const template = seatTemplateFor('theatre')
    const seats = seatsFor('theatre')

    expect(template.title).toBe('Theatre seating')
    expect(template.sections).toHaveLength(6)
    expect(seats).toHaveLength(72)
    expect(seats).toEqual(expect.arrayContaining(['A1', 'B4', 'B5', 'F12']))
    expect(new Set(seats).size).toBe(seats.length)
  })

  it('uses floor and balcony zones for concerts', () => {
    const template = seatTemplateFor('concert')
    const seats = seatsFor('concert')

    expect(template.title).toBe('Concert zones')
    expect(template.sections.map((section) => section.label)).toEqual([
      'Floor',
      'Balcony',
    ])
    expect(seats).toHaveLength(60)
    expect(seats).toEqual(expect.arrayContaining(['FLOOR-1', 'BALCONY-30']))
  })

  it('uses stadium stands for sports events', () => {
    const template = seatTemplateFor('sports')
    const seats = seatsFor('sports')

    expect(template.title).toBe('Stadium stands')
    expect(template.sections.map((section) => section.label)).toEqual([
      'North stand',
      'South stand',
      'East stand',
      'West stand',
    ])
    expect(seats).toHaveLength(80)
    expect(seats).toEqual(expect.arrayContaining(['NORTH-1', 'WEST-20']))
  })

  it('uses numbered tables for conferences', () => {
    const template = seatTemplateFor('conference')
    const seats = seatsFor('conference')

    expect(template.title).toBe('Conference tables')
    expect(template.sections).toHaveLength(6)
    expect(seats).toHaveLength(60)
    expect(seats).toEqual(expect.arrayContaining(['T1-1', 'T6-10']))
  })
})
