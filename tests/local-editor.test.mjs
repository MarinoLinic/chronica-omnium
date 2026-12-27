import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { cp, mkdir, mkdtemp, readFile, rm } from 'node:fs/promises'
import { createServer, request } from 'node:http'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { at, hash, newRecord, writeJson } from '../scripts/lib/catalog.mjs'
import { loadCatalogRows } from '../src/utils/catalog.js'

const collectionPath = '/_local/catalog'
const record = newRecord([], 'Editor fixture')
const places = [{ id: 'fixture-place', label: 'Fixture place', status: 'review', countryCodes: [], coordinates: null, source: null }]

async function startEditor(t) {
  await mkdir(at('.local'), { recursive: true })
  const root = await mkdtemp(at('.local', 'editor-test-'))
  let server
  t.after(async () => {
    if (server?.listening) await new Promise(resolve => server.close(resolve))
    await rm(root, { recursive: true, force: true })
  })
  const file = (...parts) => join(root, ...parts)
  await Promise.all(['scripts', 'src/utils'].map(dir => cp(at(dir), file(dir), { recursive: true })))
  const { localEditor } = await import(pathToFileURL(file('scripts/local-editor.mjs')).href)
  const recordFile = file('data/events', `${record.id}.json`)
  await writeJson(recordFile, record)

  const middleware = []
  localEditor().configureServer({
    middlewares: { use: (route, handler) => middleware.push(handler ? [route, handler] : ['', route]) },
    moduleGraph: { invalidateAll() {} },
  })
  server = createServer((req, res) => {
    if (req.headers['x-test-split-body']) {
      const readChunks = req[Symbol.asyncIterator].bind(req)
      req[Symbol.asyncIterator] = async function* () {
        let first = true
        for await (const chunk of readChunks()) {
          yield chunk
          // Wait until the editor has consumed the first chunk before sending the rest.
          if (first) res.writeProcessing()
          first = false
        }
      }
    }
    const url = req.url
    let index = 0
    function next() {
      const [route, handler] = middleware[index++] ?? []
      if (!handler) { res.statusCode = 404; res.end(); return }
      if (route && url !== route && !url.startsWith(`${route}/`)) return next()
      req.url = url.slice(route.length) || '/'
      handler(req, res, next)
    }
    next()
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const origin = `http://127.0.0.1:${server.address().port}`
  return { file, recordFile, origin, collectionUrl: origin + collectionPath, recordUrl: `${origin}${collectionPath}/${record.id}` }
}

test('local catalog serves only places for the picker and keeps record versions on loopback', async t => {
  const { file, recordFile, collectionUrl, recordUrl } = await startEditor(t)
  // Single-record GET works before any reference files exist.
  const detail = await fetch(recordUrl)
  assert.equal(detail.status, 200)
  assert.deepEqual(await detail.json(), { record, version: hash(await readFile(recordFile, 'utf8')) })

  await writeJson(file('data/reference/places.json'), { schemaVersion: 1, places })
  const placesUrl = `${collectionUrl}/places`
  const picker = await fetch(placesUrl)
  assert.equal(picker.status, 200)
  assert.deepEqual(await picker.json(), { places })
  assert.deepEqual(await (await fetch(collectionUrl)).json(), { records: [record], places })

  for (const url of [placesUrl, recordUrl]) {
    const status = await new Promise((resolve, reject) => {
      const req = request(url, { headers: { Host: 'example.invalid' } }, res => {
        res.resume()
        resolve(res.statusCode)
      })
      req.on('error', reject)
      req.end()
    })
    assert.equal(status, 403)
  }
})

test('local editor preserves text split inside UTF-8 bytes and refreshed rows retain their dates', async t => {
  const { file, origin, recordFile, collectionUrl, recordUrl } = await startEditor(t)
  const map = { land: 'M0 0' }
  const fixtures = {
    'data/config.json': { schemaVersion: 1, referenceYear: 2025 },
    'data/media/manifest.json': { schemaVersion: 1, items: {} },
    'data/reference/countries.json': { schemaVersion: 1, countries: [] },
    'data/reference/places.json': { schemaVersion: 1, places },
    'data/reference/time-scales.json': { time_scale: {} },
    'data/reference/period-scenes.json': { schemaVersion: 1, galleries: {}, scenes: {} },
    'data/reference/period-scene-locations.json': {
      schemaVersion: 1,
      maps: { 'present-day': { source: { title: 'Fixture', url: 'https://example.org/' }, sha256: hash(JSON.stringify(map, null, 2) + '\n') } },
      locations: {},
    },
    'data/reference/priority-method.json': {},
    'public/media/period-maps/present-day.json': map,
  }
  await mkdir(file('data/content'), { recursive: true })
  await Promise.all(Object.entries(fixtures).map(([name, value]) => writeJson(file(name), value)))
  const headers = { 'Content-Type': 'application/json', Origin: origin }
  const version = hash(await readFile(recordFile, 'utf8'))
  const notes = 'Café'
  const bytes = Buffer.from(JSON.stringify({ version, record: { notes, start: -44 } }))
  const split = bytes.indexOf(Buffer.from('é')) + 1
  assert.ok(split > 0)
  const status = await new Promise((resolve, reject) => {
    const req = request(recordUrl, {
      method: 'PUT', headers: { ...headers, 'X-Test-Split-Body': '1' }, signal: AbortSignal.timeout(10_000),
    }, res => {
      res.resume()
      resolve(res.statusCode)
    })
    req.on('information', () => req.end(bytes.subarray(split)))
    req.on('error', reject)
    req.write(bytes.subarray(0, split))
  })
  assert.equal(status, 200)
  const saved = await (await fetch(recordUrl)).json()
  assert.equal(saved.record.notes, notes)
  assert.notEqual(saved.version, version)
  const put = (payload, writeHeaders = headers) => fetch(recordUrl, {
    method: 'PUT', headers: writeHeaders, body: JSON.stringify(payload),
  })
  assert.equal((await put({ version: saved.version, record: {} }, { ...headers, Origin: 'https://example.invalid' })).status, 403)
  assert.equal((await put({ version, record: {} })).status, 409)
  assert.equal((await put({ version: saved.version, record: { notes: 'é'.repeat(512 * 1024) } })).status, 413)

  const created = await fetch(collectionUrl, { method: 'POST', headers, body: JSON.stringify({ name: 'New fixture' }) })
  assert.equal(created.status, 201)
  const { record: stub } = await created.json()
  const rows = await loadCatalogRows(`${origin}/data/catalog.json`)
  assert.equal(rows.find(row => row.id === record.id).time_start, '44 BCE')
  assert.equal(rows.find(row => row.id === stub.id).time_start, 'Date not yet added')
  assert.equal(rows.find(row => row.id === stub.id).start, null)
})
