import { ActivityType, StatusDisplayType } from 'premid'
import { logo } from './logo.js'
import metadata from './metadata.json' with { type: 'json' }

const presence = new Presence({ clientId: '1581360765129195713' })
const site = new RegExp(metadata.regExp)
const started = Math.floor(performance.timeOrigin / 1000)
const classified = 'Classified Activity'
const divisions = 'Exploring TSA Divisions'
const teams = 'Viewing Tactical Units'
let away = false

function activityDetails(): string {
  // Only match known routes and public UI markers. Never copy page text or query values.
  const path = location.hash.slice(1).split('?')[0]?.replace(/\/+$/, '') || '/'
  const has = (selector: string) => document.querySelector(selector) !== null
  if (has('#overlay-root [role="dialog"]'))
    return classified

  switch (path) {
    case '/': return 'Accessing HQ-Intermedia'
    case '/organization':
      if (has('#main .opanel.is-sealed, #main .oteam.is-sealed.is-on'))
        return classified
      if (has('#main .oteam.is-on, #main [data-toc="dir"].is-on'))
        return teams
      return 'Browsing Agent Registry'
    case '/divisions': return divisions
    case '/divisions/division-i':
    case '/divisions/division-ii':
      if (has('#main .cx--div.is-sealed, #division-team-record .seal'))
        return classified
      return has('#main [data-toc="teams"].is-on') && has('#division-team-record .rboard')
        ? teams : divisions
    case '/apply': return 'Applying to the Agency'
    case '/devlog': return 'Accessing TSA Archives'
    // Includes admin, application status, profile, sealed pages and unknown routes.
    default: return classified
  }
}

function update() {
  if (away || window.top !== window || !site.test(location.href)
    || !document.querySelector('#app > #topbar .brand-trigger__insignia')
    || !document.querySelector('#main > .page')) {
    presence.clearActivity()
    return
  }
  return presence.setActivity({
    name: metadata.service,
    type: ActivityType.Playing,
    statusDisplayType: StatusDisplayType.Name,
    details: activityDetails(),
    startTimestamp: started,
    largeImageKey: logo,
  })
}

// UpdateData also sees changes to Team selection and scroll position without navigation.
presence.on('UpdateData', update)
window.addEventListener('pagehide', () => {
  away = true
  presence.clearActivity()
})
window.addEventListener('pageshow', (event) => {
  if (event.persisted) {
    away = false
    void update()
  }
})
