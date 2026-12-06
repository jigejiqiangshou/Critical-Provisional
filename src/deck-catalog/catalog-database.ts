import type { Database } from '@sqlite.org/sqlite-wasm'
import { CatalogStorageError } from './catalog-errors'
import type { CardKind, DeckEntry, JsonObject, Release, ReleaseSummary } from './catalog'
import schema from './schema.sql?raw'

const schemaVersion = 1

export function initialize(db: Database) {
  db.exec('PRAGMA foreign_keys = ON; PRAGMA recursive_triggers = ON;')
  const version = db.selectValue('PRAGMA user_version')
  if (version === schemaVersion) return
  if (version !== 0) throw new CatalogStorageError('unavailable', `Unsupported catalog schema version ${version}`)
  db.transaction('IMMEDIATE', (tx) => {
    tx.exec(schema)
    tx.exec(`PRAGMA user_version = ${schemaVersion}`)
  })
}

export function getRelease(db: Database, releaseId: string): Release | undefined {
  const meta = db.selectObject('SELECT rules_version FROM releases WHERE id = ? AND sealed = 1', [releaseId])
  if (!meta) return undefined
  const cards = db.selectObjects(
    'SELECT id, name, kind, flagship, data FROM release_cards WHERE release_id = ? ORDER BY id',
    [releaseId],
  ).map((row) => ({
    id: row.id as string,
    name: row.name as string,
    kind: row.kind as CardKind,
    flagship: row.flagship === 1,
    data: JSON.parse(row.data as string) as JsonObject,
  }))
  const entriesByPreset = new Map<string, DeckEntry[]>()
  for (const row of db.selectObjects(
    'SELECT preset_id, card_id, quantity FROM release_preset_entries WHERE release_id = ? ORDER BY preset_id, position',
    [releaseId],
  )) {
    const id = row.preset_id as string
    const entries = entriesByPreset.get(id) ?? []
    entries.push({ cardId: row.card_id as string, quantity: row.quantity as number })
    entriesByPreset.set(id, entries)
  }
  const presets = db.selectObjects(
    'SELECT id, name FROM release_presets WHERE release_id = ? ORDER BY id',
    [releaseId],
  ).map((row) => ({
    id: row.id as string,
    name: row.name as string,
    entries: entriesByPreset.get(row.id as string) ?? [],
  }))
  return { id: releaseId, rulesVersion: meta.rules_version as string, cards, presets }
}

export function listReleases(db: Database): ReleaseSummary[] {
  return db.selectObjects('SELECT id, rules_version FROM releases WHERE sealed = 1 ORDER BY id')
    .map((row) => ({ id: row.id as string, rulesVersion: row.rules_version as string }))
}

function invalidRelease(message: string): never {
  throw new CatalogStorageError('invalid-release', message)
}

function nonblank(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

function encodeCardData(value: JsonObject): string {
  if (!value || Object.getPrototypeOf(value) !== Object.prototype) invalidRelease('Card data must be a JSON object')
  try {
    return JSON.stringify(value, function (this: Record<string, unknown>, key: string) {
      // Inspect the original child so a Date translated by toJSON cannot enter the catalog.
      const child = this[key]
      const object = child !== null && typeof child === 'object'
      if (child === null || typeof child === 'string' || typeof child === 'boolean' || Number.isFinite(child)
        || (object && (Array.isArray(child) || Object.getPrototypeOf(child) === Object.prototype))) return child
      invalidRelease('Card data must contain only JSON values')
    })
  } catch (error) {
    invalidRelease(error instanceof Error ? error.message : 'Card data could not be encoded')
  }
}

export function writeRelease(db: Database, release: Release) {
  if (!release || !nonblank(release.id) || !nonblank(release.rulesVersion)
    || !Array.isArray(release.cards) || !Array.isArray(release.presets)) {
    invalidRelease('Release ID, rules version, cards, and presets are required')
  }
  db.transaction('IMMEDIATE', (tx) => {
    if (tx.selectValue('SELECT 1 FROM releases WHERE id = ?', [release.id])) {
      throw new CatalogStorageError('release-exists', `Release ${release.id} already exists`)
    }
    tx.exec({ sql: 'INSERT INTO releases (id, rules_version) VALUES (?, ?)', bind: [release.id, release.rulesVersion] })
    for (const card of release.cards) {
      if (!card || !nonblank(card.id) || !nonblank(card.name) || typeof card.flagship !== 'boolean') {
        invalidRelease('Card ID, name, and flagship status are required')
      }
      if (!(card.kind === 'unit' || card.kind === 'spell' || card.kind === 'trap' || card.kind === 'ace')) {
        invalidRelease(`Card ${card.id} has an unsupported kind`)
      }
      tx.exec({ sql: 'INSERT INTO card_identities (id) VALUES (?) ON CONFLICT DO NOTHING', bind: [card.id] })
      tx.exec({
        sql: 'INSERT INTO release_cards (release_id, id, name, kind, flagship, data) VALUES (?, ?, ?, ?, ?, ?)',
        bind: [release.id, card.id, card.name, card.kind, Number(card.flagship), encodeCardData(card.data)],
      })
    }
    for (const preset of release.presets) {
      if (!preset || !nonblank(preset.id) || !nonblank(preset.name) || !Array.isArray(preset.entries)) {
        invalidRelease('Preset ID, name, and entries are required')
      }
      tx.exec({
        sql: 'INSERT INTO release_presets (release_id, id, name) VALUES (?, ?, ?)',
        bind: [release.id, preset.id, preset.name],
      })
      for (const [position, entry] of preset.entries.entries()) {
        if (!entry || !nonblank(entry.cardId) || !Number.isSafeInteger(entry.quantity) || entry.quantity < 1) {
          invalidRelease('Preset entries require a card ID and positive safe-integer quantity')
        }
        tx.exec({
          sql: 'INSERT INTO release_preset_entries (release_id, preset_id, position, card_id, quantity) VALUES (?, ?, ?, ?, ?)',
          bind: [release.id, preset.id, position, entry.cardId, entry.quantity],
        })
      }
    }
    tx.exec({ sql: 'UPDATE releases SET sealed = 1 WHERE id = ?', bind: [release.id] })
  })
}
