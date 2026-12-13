export function formatDateTime(value: string): string {
  return new Date(value).toLocaleString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function formatDate(value: string): string {
  return new Date(value).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

const currency = new Intl.NumberFormat(undefined, {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
})

export function formatMoney(value: number): string {
  return currency.format(value)
}

export function hasStarted(dateTime: string, now: number = Date.now()): boolean {
  return new Date(dateTime).getTime() <= now
}

export function isSoldOut(seatsAvailable: number): boolean {
  return seatsAvailable <= 0
}

export function isBookable(
  event: { dateTime: string; seatsAvailable: number },
  now: number = Date.now(),
): boolean {
  return !isSoldOut(event.seatsAvailable) && !hasStarted(event.dateTime, now)
}

/** Convert an ISO string to the value format used by <input type="datetime-local">. */
export function toLocalInputValue(iso: string): string {
  const date = new Date(iso)
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`
}

/** Convert a datetime-local value (local time) to an ISO timestamp (UTC). */
export function fromLocalInputValue(value: string): string {
  return new Date(value).toISOString()
}

/** Today's date in the local timezone, formatted for <input type="date">. */
export function todayLocalDate(now: Date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

const CATEGORY_LABELS: Record<string, string> = {
  theatre: 'Movies',
  movies: 'Movies',
}

export function categoryLabel(category: string): string {
  return (
    CATEGORY_LABELS[category] ??
    category.charAt(0).toUpperCase() + category.slice(1)
  )
}
