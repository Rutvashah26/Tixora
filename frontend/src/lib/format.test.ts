import { describe, expect, it } from 'vitest'
import {
  fromLocalInputValue,
  hasStarted,
  isBookable,
  isSoldOut,
  toLocalInputValue,
  todayLocalDate,
} from './format'

describe('date and availability helpers', () => {
  const now = new Date('2030-01-01T12:00:00Z').getTime()

  it('treats the exact start time as started', () => {
    expect(hasStarted('2030-01-01T12:00:00Z', now)).toBe(true)
    expect(hasStarted('2030-01-01T12:00:01Z', now)).toBe(false)
  })

  it('marks sold out events as not bookable', () => {
    expect(isSoldOut(0)).toBe(true)
    expect(isBookable({ dateTime: '2030-01-02T12:00:00Z', seatsAvailable: 0 }, now)).toBe(
      false,
    )
  })

  it('marks started events as not bookable', () => {
    expect(
      isBookable({ dateTime: '2030-01-01T11:59:59Z', seatsAvailable: 5 }, now),
    ).toBe(false)
  })

  it('allows booking a future event with seats', () => {
    expect(
      isBookable({ dateTime: '2030-01-02T12:00:00Z', seatsAvailable: 1 }, now),
    ).toBe(true)
  })

  it('round-trips a local datetime input value', () => {
    const iso = '2030-05-04T18:30:00.000Z'
    expect(fromLocalInputValue(toLocalInputValue(iso))).toBe(iso)
  })

  it('formats today in the local timezone for date inputs', () => {
    expect(todayLocalDate(new Date(2030, 4, 15, 23, 30))).toBe('2030-05-15')
    expect(todayLocalDate(new Date(2030, 0, 2, 0, 5))).toBe('2030-01-02')
  })
})
