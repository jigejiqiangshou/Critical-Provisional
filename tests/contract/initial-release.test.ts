import sqlite3InitModule from '@sqlite.org/sqlite-wasm'
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { buildBundledInitialRelease } from '../../scripts/build-initial-release'
import type { CatalogStorage, Release } from '../../src/deck-catalog/catalog'
import { getRelease, initialize, listReleases, writeRelease } from '../../src/deck-catalog/catalog-database'
import { validateDeck } from '../../src/deck-catalog/deck-validation'
import { initialReleaseId, prepareInitialRelease } from '../../src/deck-catalog/initial-release'

let bundled: Awaited<ReturnType<typeof buildBundledInitialRelease>>
let sqlite: Awaited<ReturnType<typeof sqlite3InitModule>>
let database: InstanceType<typeof sqlite.oo1.DB>
let committedWrites: number

beforeAll(async () => {
  const [resource, engine] = await Promise.all([buildBundledInitialRelease(), sqlite3InitModule()])
  bundled = resource
  sqlite = engine
})

beforeEach(() => {
  database = new sqlite.oo1.DB(':memory:')
  initialize(database)
  committedWrites = 0
})

afterEach(() => database?.close())

async function openStorage(): Promise<CatalogStorage> {
  return {
    catalog: {
      getRelease: async id => getRelease(database, id),
      listReleases: async () => listReleases(database),
    },
    writeRelease: async release => {
      writeRelease(database, release)
      committedWrites++
    },
    close: async () => {},
  }
}

describe('bundled initial release', () => {
  it('commits the full library and source-mapped legal presets from empty storage', async () => {
    const { release, provenance } = bundled
    const committed = await prepareInitialRelease(release, openStorage)
    expect(committed.id).toBe(initialReleaseId)
    expect(listReleases(database)).toEqual([{ id: initialReleaseId, rulesVersion: release.rulesVersion }])
    expect(committed.cards).toHaveLength(129)
    expect(provenance.cards.map(({ cardId, name }) => ({ cardId, name }))).toEqual(
      release.cards.map(({ id, name }) => ({ cardId: id, name })),
    )
    expect(committed.presets).toHaveLength(4)
    for (const preset of committed.presets) {
      expect(validateDeck(committed, preset.entries)).toMatchObject({ ok: true })
      expect(provenance.presets.find(source => source.id === preset.id)).toMatchObject({ entries: preset.entries })
    }
    const excluded = provenance.presets.find(preset => preset.key === '杀破狼')!
    expect(committed.presets.some(preset => preset.id === excluded.id)).toBe(false)
    expect(excluded).not.toHaveProperty('entries')
    expect(excluded).toMatchObject({ excluded: { code: 'flagship-count', expected: 1, actual: 2 } })
    expect(() => database.exec("UPDATE releases SET rules_version = 'modified'")).toThrow()
  })

  it('rolls back all writes if preparation stops after inserting cards and a preset, then retries once', async () => {
    database.exec(`
      CREATE TEMP TRIGGER interrupt_initial_release BEFORE INSERT ON release_preset_entries
      WHEN NEW.position = 1
      BEGIN SELECT RAISE(ABORT, 'interrupted initial release'); END
    `)
    await expect(prepareInitialRelease(bundled.release, openStorage)).rejects.toThrow('interrupted initial release')
    expect(listReleases(database)).toEqual([])
    for (const table of ['releases', 'card_identities', 'release_cards', 'release_presets', 'release_preset_entries']) {
      expect(database.selectValue(`SELECT count(*) FROM ${table}`), table).toBe(0)
    }

    database.exec('DROP TRIGGER interrupt_initial_release')
    await Promise.all([
      prepareInitialRelease(bundled.release, openStorage),
      prepareInitialRelease(bundled.release, openStorage),
    ])
    expect(committedWrites).toBe(1)
    expect(listReleases(database)).toEqual([{ id: initialReleaseId, rulesVersion: bundled.release.rulesVersion }])
  })

  it('preserves both a prior release and the previously prepared initial release on subsequent starts', async () => {
    const { release } = bundled
    const prior = { ...release, id: 'another-release', cards: [release.cards[0]], presets: [] }
    writeRelease(database, prior)
    const initial = await prepareInitialRelease(release, openStorage)

    await expect(prepareInitialRelease(release, openStorage)).resolves.toEqual(initial)
    expect(getRelease(database, prior.id)).toEqual(prior)
    expect(committedWrites).toBe(1)
    expect(listReleases(database)).toHaveLength(2)
  })

  it('does not open storage for an unavailable rules version, unknown effect, missing card or invalid preset', async () => {
    const { release } = bundled
    const [first, ...rest] = release.cards
    const [preset, ...otherPresets] = release.presets
    const candidates: Release[] = [
      { ...release, rulesVersion: 'unavailable' },
      { ...release, cards: [{ ...first, data: { ...first.data, effects: [{ trigger: 'play', steps: [{ type: 'unknown' }] }] } }, ...rest] },
      { ...release, cards: rest },
      { ...release, presets: [{ ...preset, entries: [{ cardId: 'missing', quantity: 1 }, ...preset.entries] }, ...otherPresets] },
    ]
    for (const candidate of candidates) {
      await expect(prepareInitialRelease(candidate, async () => {
        throw new Error('validation reached storage')
      })).rejects.not.toThrow('validation reached storage')
    }
    expect(listReleases(database)).toEqual([])
  })

  it('keeps a conflicting sealed initial ID intact and reports a failed preparation', async () => {
    const { release } = bundled
    const conflicting = { ...release, cards: [release.cards[0]], presets: [] }
    writeRelease(database, conflicting)
    await expect(prepareInitialRelease(release, openStorage)).rejects.toThrow('does not match')
    expect(getRelease(database, initialReleaseId)).toEqual(conflicting)
    expect(committedWrites).toBe(0)
  })
})
