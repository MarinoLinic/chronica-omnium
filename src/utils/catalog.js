import { resolveDates } from './dates.js'

export function prepareCatalogRows(rows) {
  // The compact catalog omits null years.
  return rows.map(row => resolveDates({ ...row, start: row.start ?? null, end: row.end ?? null }))
}

export async function loadCatalogRows(url = '/data/catalog.json') {
  const response = await fetch(url, { cache: 'no-store' })
  if (!response.ok) throw new Error('Could not reload catalog')
  return prepareCatalogRows(await response.json())
}
