// Run with Node 24. Only the isolated PreMiD checkout contains generated TS and CLI output.
import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { insignia } from '../src/components/icons.js'

const root = import.meta.dirname
const tools = join(root, '.tools/Activities')
const require = createRequire(join(tools, 'cli/package.json'))
const sharp = require('sharp')
const { validate } = require('jsonschema')
const metadata = JSON.parse(readFileSync(join(root, 'metadata.json'), 'utf8'))
const schema = require(join(tools, 'schemas/metadata/1.17.json'))
validate(metadata, schema, { throwError: true })
const folder = join(tools, 'websites/T', metadata.service)
mkdirSync(folder, { recursive: true })
for (const file of ['metadata.json', 'presence.ts'])
  copyFileSync(join(root, file), join(folder, file))

// Render the actual navigation insignia once. Never read a visitor's DOM for artwork.
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512"
  viewBox="-18 -12 136 136" color="#E1BD55">
  <rect x="-18" y="-12" width="136" height="136" fill="#0C1525"/>
  ${insignia({ strokeWidth: 2.4 }).toString().replace('<svg ', '<svg width="100" height="112" ')}
</svg>`
const png = await sharp(Buffer.from(svg)).png({ palette: true }).toBuffer()
writeFileSync(join(root, 'tsa-logo.png'), png)
writeFileSync(join(folder, 'logo.ts'), `export const logo = 'data:image/png;base64,${png.toString('base64')}'\n`)

const args = ['cli/dist/index.js', 'build', metadata.service, '--zip']
if (process.argv.includes('--validate')) args.push('--validate')
execFileSync(process.execPath, args, { cwd: tools, stdio: 'inherit' })
const zip = join(root, 'TSA-Closed-Alpha.zip')
copyFileSync(join(folder, 'dist', metadata.service + '.zip'), zip)
console.log(zip)
