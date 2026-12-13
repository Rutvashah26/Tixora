import { chromium } from 'playwright-core'
import fs from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const base = process.env.APP_URL ?? 'http://localhost:5173'
// Local-dev admin credentials come from the environment; never hardcode them.
const adminEmail = process.env.ADMIN_EMAIL
const adminPassword = process.env.ADMIN_PASSWORD
if (!adminEmail || !adminPassword) {
  throw new Error(
    'Set ADMIN_EMAIL and ADMIN_PASSWORD env vars (local dev admin credentials) before running this script.',
  )
}
const output = new URL('../../docs/screenshots/', import.meta.url)
await fs.mkdir(output, { recursive: true })

const browser = await chromium.launch({ channel: 'msedge', headless: true })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })

async function shot(name) {
  await page.screenshot({ path: fileURLToPath(new URL(name, output)), fullPage: false })
  console.log(`captured ${name}`)
}

async function settleToasts() {
  await page
    .locator('[role="status"]')
    .first()
    .waitFor({ state: 'hidden', timeout: 6000 })
    .catch(() => {})
}

async function settleHero() {
  // Let the typewriter finish so the hero copy is fully readable.
  await page.waitForTimeout(2600)
}

await page.goto(`${base}/login`, { waitUntil: 'domcontentloaded' })
await page.getByRole('heading', { name: 'Welcome back' }).waitFor()
await shot('01-login.png')

await page.getByLabel('Email').fill(adminEmail)
await page.getByLabel('Password').fill(adminPassword)
await page.getByRole('button', { name: 'Sign in' }).click()
await page.waitForURL(base + '/')
await page.getByRole('heading', { name: /Effortless/ }).waitFor()
await settleToasts()
await settleHero()
await shot('02-home.png')

// Movie cards are identified by their showtime window.
await Promise.all([
  page.waitForResponse(
    (response) =>
      response.url().includes('/events/search') &&
      response.url().includes('category=theatre'),
  ),
  page.getByRole('button', { name: 'Movies' }).first().click(),
])
const movieCard = page.locator('article').filter({ hasText: 'Showtimes daily' }).first()
await movieCard.getByRole('button', { name: 'Showtimes' }).click()
const dialog = page.getByRole('dialog')
await dialog.waitFor()
await dialog.getByRole('button', { name: 'Select showtime' }).click()
await dialog.getByText('Cancellation available').waitFor()

// Today's late shows can already have started; fall back to tomorrow.
const showtime = /AM|PM/
const enabledShows = dialog.locator('button[aria-pressed]:not([disabled])').filter({ hasText: showtime })
if ((await enabledShows.count()) === 0) {
  await dialog.locator('button[aria-pressed]').nth(1).click()
}
await enabledShows.first().click()
await dialog.getByRole('button', { name: 'Select seats' }).and(page.locator(':enabled')).waitFor()
await page.waitForTimeout(300)
await shot('11-showtimes.png')

await dialog.getByRole('button', { name: 'Select seats' }).click()
await dialog.getByText('Change show').waitFor()
await dialog.locator('button[aria-label^="Seat "]:enabled').first().click()
await page.waitForTimeout(250)
await shot('03-booking-modal.png')

await dialog.getByRole('button', { name: /^Confirm/ }).click()
await dialog.waitFor({ state: 'hidden' })
await settleToasts()
await page.waitForTimeout(600)
await shot('04-home-after-booking.png')

await page.getByRole('link', { name: 'My bookings' }).click()
await page.getByRole('heading', { name: 'My bookings' }).waitFor()
await page.getByText('Total paid').first().waitFor({ timeout: 15000 })
await settleToasts()
await page.waitForTimeout(400)
await shot('05-my-bookings.png')

await page.getByRole('link', { name: 'Admin' }).click()
await page.getByRole('heading', { name: 'Admin panel' }).waitFor()
await settleToasts()
await page.waitForTimeout(300)
await shot('06-admin.png')

await page.getByRole('button', { name: 'Delete' }).first().click()
await page.getByRole('dialog').waitFor()
await shot('09-delete-confirm.png')
await page.getByRole('button', { name: 'Cancel' }).click()
await page.getByRole('dialog').waitFor({ state: 'hidden' })

await page.setViewportSize({ width: 1440, height: 1200 })
await page.goto(base + '/', { waitUntil: 'domcontentloaded' })
await page.getByRole('heading', { name: /Effortless/ }).waitFor()
await settleHero()
// Results refresh automatically while typing; no Apply click needed.
await page.getByLabel('Name or venue').fill('horizon')
await page.getByText('1 event', { exact: true }).waitFor()
await settleToasts()
await page.getByRole('heading', { name: /Upcoming/ }).scrollIntoViewIfNeeded()
await page.waitForTimeout(300)
await shot('08-search-results.png')

await page.getByLabel('Name or venue').fill('zzz-no-match')
await page.getByText('No events match your filters').waitFor()
await page.getByText('No events match your filters').scrollIntoViewIfNeeded()
await page.waitForTimeout(300)
await shot('10-empty-state.png')
await page.getByRole('button', { name: 'Reset filters' }).click()
await page.getByText('No events match your filters').waitFor({ state: 'hidden' })
await page.getByRole('button', { name: /Book tickets|Showtimes/ }).first().waitFor()

await page.setViewportSize({ width: 390, height: 844 })
await page.goto(base + '/', { waitUntil: 'domcontentloaded' })
await page.getByRole('heading', { name: /Effortless/ }).waitFor()
await settleHero()
await shot('07-mobile-home.png')

await browser.close()
console.log('done')
