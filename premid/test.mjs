// Offline by default. --cloudflare only loads public HTML, styles and scripts, never the API.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { chromium } from '@playwright/test'
import { build } from 'vite'
import config from '../vite.config.js'

const root = import.meta.dirname
const require = createRequire(join(root, '.tools/Activities/cli/package.json'))
const Zip = require('adm-zip')
const zip = new Zip(join(root, 'TSA-Closed-Alpha.zip'))
assert.deepEqual(zip.getEntries().map(e => e.entryName).sort(), ['metadata.json', 'presence.js'])
const metadata = JSON.parse(zip.readAsText('metadata.json'))
assert.deepEqual(metadata, JSON.parse(readFileSync(join(root, 'metadata.json'), 'utf8')))
const site = 'https://tsa-website.tsa-website.workers.dev/'
const matches = new RegExp(metadata.regExp)
for (const url of [site, site + '#/apply', site + 'index.html?x=1#/status', site + '?x=1#/'])
  assert(matches.test(url))
for (const url of [site + 'api/tsa/login', site + 'other', site.replace('dev/', 'dev.example/'), site.replace('https', 'http')])
  assert(!matches.test(url))

process.env.VITE_TSA_LIVE = 'false'
const options = config({ mode: 'production' })
const remote = process.argv.includes('--cloudflare')
const bundle = remote ? [] : (await build({ ...options, configFile: false, logLevel: 'error', build: { ...options.build, write: false } })).output
const files = new Map(bundle.map(item => [item.fileName, item.code ?? item.source]))
const browser = await chromium.launch()
try {
  const page = await browser.newPage({ reducedMotion: 'reduce', serviceWorkers: 'block' })
  const errors = []
  page.on('pageerror', err => errors.push(err.message))
  await page.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.origin !== new URL(site).origin) return route.abort()
    const path = url.pathname.slice(1) || 'index.html'
    if (remote && route.request().method() === 'GET' && !url.search
      && (path === 'index.html' || /^assets\/[\w.-]+\.(?:js|css)$/.test(path)))
      return route.continue()
    if (path.startsWith('api/tsa/')) {
      const replies = {
        session: { user: null, application: null },
        presence: { total: 0, guests: 0, people: [], more: 0, pinned: [] },
        progress: { milestones: [] },
      }
      return route.fulfill({ json: replies[path.slice(8)] ?? [] })
    }
    const body = files.get(path)
    if (body != null) {
      const contentType = path.endsWith('.js') ? 'text/javascript' : path.endsWith('.css') ? 'text/css' : 'text/html'
      return route.fulfill({ body, contentType })
    }
    if (path === 'devlog.json') return route.fulfill({ json: { releases: [] } })
    return route.abort()
  })
  await page.goto(site, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('#main > .page')
  await page.evaluate(() => {
    window.Presence = class {
      constructor(config) { window.client = config.clientId }
      on(event, handler) { window[event] = handler }
      async setActivity(payload) { window.payload = payload }
      clearActivity() { window.payload = null }
    }
  })
  await page.addScriptTag({ content: zip.readAsText('presence.js') })
  assert.equal(await page.evaluate(() => window.client), '1581360765129195713')
  const start = await page.evaluate(() => Math.floor(performance.timeOrigin / 1000))
  const logo = 'data:image/png;base64,' + readFileSync(join(root, 'tsa-logo.png')).toString('base64')
  let checks = 0
  async function expect(details) {
    const data = await page.evaluate(async () => {
      await window.UpdateData()
      return window.payload
    })
    if (details === null) assert.equal(data, null)
    else {
      assert.equal(data?.largeImageKey === logo, true, 'Expected TSA insignia')
      delete data.largeImageKey
      assert.deepEqual(data, {
        name: 'TSA — Eternal Mission', type: 0, statusDisplayType: 0,
        details, startTimestamp: start,
      })
    }
    checks++
  }
  async function go(hash, details) {
    await page.evaluate(hash => {
      document.querySelector('#main > .page').setAttribute('data-former', '')
      location.hash = hash
    }, hash)
    await page.waitForSelector('#main > .page:not([data-former]) > *', { state: 'attached' })
    await expect(details)
  }
  const hidden = 'Classified Activity'
  const units = 'Viewing Tactical Units'
  const hq = 'Accessing HQ-Intermedia'
  const divisions = 'Exploring TSA Divisions'
  await expect(hq)
  await go('/organization', 'Browsing Agent Registry')
  await page.locator('[data-pick-team="2"]').evaluate(el => el.click())
  await expect(units)
  await page.locator('[data-pick-div="division-iii"]').evaluate(el => el.click())
  await expect(hidden)
  await go('/divisions', divisions)
  await go('/divisions/division-ii', divisions)
  await page.locator('[data-toc="teams"]').evaluate(el => el.click())
  await page.waitForSelector('[data-toc="teams"].is-on', { state: 'attached' })
  await expect(units)
  await page.locator('[data-team-select="11"]').evaluate(el => el.click())
  await expect(hidden)
  await go('/apply?candidate=SECRET', 'Applying to the Agency')
  await page.locator('[data-start-login]').evaluate(el => el.click())
  await expect(hidden)
  await page.keyboard.press('Escape')
  await page.waitForSelector('#overlay-root [role="dialog"]', { state: 'detached' })
  await go('/devlog', 'Accessing TSA Archives')
  for (const route of ['/world', '/timeline', '/divisions/division-iii', '/divisions/division-iv', '/status', '/admin?tab=SECRET', '/profile', '/unknown/SECRET'])
    await go(route, hidden)
  await go('/', hq)
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide')))
  assert.equal(await page.evaluate(() => window.payload), null)
  await expect(null)
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })))
  await expect(hq)
  await page.evaluate(() => history.replaceState(null, '', '/api/tsa/callback?code=SECRET'))
  await expect(null)
  assert.deepEqual(errors, [])
  console.log(`PASS — ZIP, host boundaries, ${checks} payload/cleanup checks, no browser errors`)
} finally {
  await browser.close()
}
