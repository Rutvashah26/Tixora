import { chromium } from 'playwright'
import fs from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const base = process.env.APP_URL ?? 'http://localhost:5173'
const output = new URL('../../docs/screenshots/', import.meta.url)
await fs.mkdir(output, { recursive: true })

const browser = await chromium.launch({ channel: 'msedge', headless: true })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })

async function shot(name) {
  await page.screenshot({ path: fileURLToPath(new URL(name, output)), fullPage: false })
  console.log(`captured ${name}`)
}

await page.goto(base, { waitUntil: 'domcontentloaded' })
await page.waitForURL('**/login')
await shot('01-login.png')

await page.getByLabel('Email').fill('admin@example.com')
await page.getByLabel('Password').fill('AdminPass123!')
await page.getByRole('button', { name: 'Sign in' }).click()
await page.waitForURL(base + '/')
await page.getByRole('heading', { name: 'Explore the events' }).waitFor()
await shot('02-home.png')

await page.getByRole('button', { name: 'Book tickets' }).first().click()
await page.getByRole('dialog').waitFor()
await shot('03-booking-modal.png')

await page.getByRole('button', { name: /^Confirm/ }).click()
await page.getByRole('dialog').waitFor({ state: 'hidden' })
await page.waitForTimeout(600)
await shot('04-home-after-booking.png')

await page.getByRole('link', { name: 'My bookings' }).click()
await page.getByRole('heading', { name: 'My bookings' }).waitFor()
await page.waitForTimeout(300)
await shot('05-my-bookings.png')

await page.getByRole('link', { name: 'Admin' }).click()
await page.getByRole('heading', { name: 'Admin panel' }).waitFor()
await page.waitForTimeout(300)
await shot('06-admin.png')

await page.getByRole('button', { name: 'Delete' }).first().click()
await page.getByRole('dialog').waitFor()
await shot('09-delete-confirm.png')
await page.getByRole('button', { name: 'Cancel' }).click()
await page.getByRole('dialog').waitFor({ state: 'hidden' })

await page.setViewportSize({ width: 1440, height: 900 })
await page.getByRole('link', { name: 'Events' }).click()
await page.getByLabel('Name or venue').fill('arena')
await page.getByRole('button', { name: 'Apply filters' }).click()
await page.getByText('1 event', { exact: true }).waitFor()
await shot('08-search-results.png')

await page.getByLabel('Name or venue').fill('zzz-no-match')
await page.getByRole('button', { name: 'Apply filters' }).click()
await page.getByText('No events match your filters').waitFor()
await shot('10-empty-state.png')
await page.getByRole('button', { name: 'Reset filters' }).click()
await page.getByText('4 events', { exact: true }).waitFor()

await page.setViewportSize({ width: 390, height: 844 })
await page.goto(base + '/', { waitUntil: 'domcontentloaded' })
await page.getByRole('heading', { name: 'Explore the events' }).waitFor()
await shot('07-mobile-home.png')

await browser.close()
console.log('done')
