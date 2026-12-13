import { describe, expect, it } from 'vitest'
import {
  bookingTemplateKind,
  seatShortLabel,
  seatTemplateFor,
  seatRows,
  SEAT_TEMPLATES,
} from './seatTemplates'

describe('seat templates', () => {
  it('provides a template for theatre and comedy only', () => {
    expect(Object.keys(SEAT_TEMPLATES).sort()).toEqual(['comedy', 'theatre'])
  })

  it('lays out the theatre as orchestra, grand circle and royal balcony', () => {
    const template = seatTemplateFor('theatre')

    expect(template.title).toBe('Theatre seating')
    expect(template.maxTickets).toBe(10)
    expect(template.sections.map((section) => section.label)).toEqual([
      'Orchestra',
      'Grand Circle',
      'Royal Balcony',
    ])
    expect(template.sections[0].rows[0].widths).toEqual([3, 6, 3])
    expect(template.sections[1].rows[0].widths).toEqual([4, 6, 4])
    expect(template.sections[2].rows[0].widths).toEqual([2, 2, 2, 2, 2])
  })

  it('generates every theatre seat exactly once', () => {
    const seats = seatRows(seatTemplateFor('theatre')).flatMap((row) => row.seats)

    expect(seats).toHaveLength(98)
    expect(new Set(seats).size).toBe(98)
    expect(seats).toEqual(expect.arrayContaining(['A1', 'B4', 'F14', 'H10']))
  })

  it('marks the middle seats of each theatre row as best view', () => {
    const orchestra = seatTemplateFor('theatre').sections[0].rows[0]

    expect(orchestra.bestSeats).toEqual(['A5', 'A6', 'A7', 'A8'])
  })

  it('lays out comedy front-row tables and standard rows', () => {
    const template = seatTemplateFor('comedy')

    expect(template.title).toBe('Comedy club')
    expect(template.maxTickets).toBe(6)
    expect(template.crowdWorkZone).toBe(true)
    expect(template.sections.map((section) => section.label)).toEqual([
      'Front-Row Tables',
      'Standard Rows',
    ])
    const seats = seatRows(template).flatMap((row) => row.seats)
    expect(seats).toHaveLength(86)
    expect(seats).toEqual(
      expect.arrayContaining(['FRONT-1', 'FRONT-16', 'STD-1', 'STD-70']),
    )
  })

  it('maps each category to one of four reusable templates', () => {
    expect(bookingTemplateKind('theatre')).toBe('seatmap')
    expect(bookingTemplateKind('comedy')).toBe('seatmap')
    expect(bookingTemplateKind('sports')).toBe('zone')
    expect(bookingTemplateKind('concert')).toBe('zone')
    expect(bookingTemplateKind('festival')).toBe('timeslot')
    expect(bookingTemplateKind('exhibition')).toBe('timeslot')
    expect(bookingTemplateKind('conference')).toBe('standard')
  })

  it('shortens prefixed seat labels for compact buttons', () => {
    expect(seatShortLabel('B4')).toBe('B4')
    expect(seatShortLabel('FRONT-12')).toBe('12')
  })
})
