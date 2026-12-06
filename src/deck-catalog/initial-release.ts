import { officialCardData } from '../match/official-state'
import type { OfficialEffect } from '../match/official-state'
import { CatalogStorageError, openCatalogStorage } from './catalog'
import type { CatalogStorage, DeckEntry, Release } from './catalog'
import { validateDeck } from './deck-validation'
import { assertInitialEffectsReady } from './effect-definitions'
import legacyCards from './legacy-card-sources.json'

export const initialReleaseId = 'initial:1'
export const initialRulesVersion = '1'

export const initialPresets = [
  { key: '百川', id: 'initial:preset-baichuan', name: '百川 · 无敌', included: true },
  { key: '燎原', id: 'initial:preset-liaoyuan', name: '朱雀快攻 · 燎原', included: true },
  { key: '玄冥', id: 'initial:preset-xuanming', name: '玄武控制 · 玄冥', included: true },
  { key: '杀破狼', id: 'initial:preset-shapolang', name: '白虎斩杀 · 杀破狼', included: false },
  { key: '万物生', id: 'initial:preset-wanwusheng', name: '青龙生长 · 万物生', included: true },
] as const

export interface BundledInitialRelease {
  readonly release: Release
  readonly provenance: {
    readonly sources: Readonly<Record<string, string>>
    readonly cards: readonly {
      readonly cardId: string
      readonly name: string
      readonly line2d: number
      readonly line3d: number
      readonly faceLine: number
      readonly sourceDigest: string
    }[]
    readonly presets: readonly PresetProvenance[]
  }
}

type PresetProvenance = {
  readonly id: string
  readonly key: string
  readonly name: string
  readonly line2d: number
  readonly line3d: number
} & (
  | { readonly entries: readonly DeckEntry[] }
  | { readonly excluded: { readonly code: 'flagship-count'; readonly expected: number; readonly actual: number } }
)

function initialError(message: string): never {
  throw new CatalogStorageError('invalid-release', message)
}

function hasOnlyKeys(value: object, keys: readonly string[]): boolean {
  return Object.keys(value).every(key => keys.includes(key))
}

/** Validate relationships and official lists before handing a release to the publisher. */
export function validateLibrary(release: Release): void {
  const cardsById = new Map(release.cards.map(card => [card.id, card]))
  const names = new Set(release.cards.map(card => card.name))
  if (!release.cards.length || cardsById.size !== release.cards.length) initialError('Empty library or duplicate card ID')
  for (const card of release.cards) {
    const { evolveFrom, summonCondition, effects, divine, sacrifice } = officialCardData(card)
    if (evolveFrom?.some(id => cardsById.get(id)?.kind !== 'unit')) {
      initialError(`Unknown evolution base: ${card.id}`)
    }
    if (summonCondition?.type === 'ownUnitName' &&
        !release.cards.some(candidate => candidate.kind === 'unit' && candidate.name === summonCondition.name)) {
      initialError(`Unknown summoning prerequisite: ${card.id}`)
    }
    function verifySearchReferences(steps: readonly OfficialEffect[]) {
      for (const step of steps) {
        if (step.type === 'search-deck' && step.names?.some(name => !names.has(name))) {
          initialError(`Unknown card in search filter: ${card.id}`)
        }
        if (step.type === 'hand-cost') verifySearchReferences(step.onSelect)
      }
    }
    for (const { steps } of effects ?? []) verifySearchReferences(steps)
    if (divine?.steps) verifySearchReferences(divine.steps)
    if (sacrifice?.steps) verifySearchReferences(sacrifice.steps)
  }
  const presetIds = new Set<string>()
  for (const preset of release.presets) {
    if (!preset.id.trim() || !preset.name.trim() || presetIds.has(preset.id)) initialError(`Invalid preset identity: ${preset.id}`)
    presetIds.add(preset.id)
    const result = validateDeck(release, preset.entries)
    if (!result.ok) initialError(`Invalid preset ${preset.name}: ${JSON.stringify(result.diagnostics)}`)
  }
}

export function validateInitialRelease(release: Release): void {
  if (release.id !== initialReleaseId || !hasOnlyKeys(release, ['id', 'rulesVersion', 'cards', 'presets'])) {
    initialError('Unexpected initial release identity or fields')
  }
  if (release.rulesVersion !== initialRulesVersion) initialError('Unexpected initial rules version')
  // D04 and the T045 audit check the locked version and the concrete data of every migrated card.
  assertInitialEffectsReady(release.cards, release.rulesVersion)
  const byName = new Map(release.cards.map(card => [card.name, card]))
  const dataFields = ['attack', 'health', 'attr', 'keywords', 'shield', 'evolveFrom', 'evoStage',
    'summonCondition', 'skill', 'oncePerTurn', 'effects', 'divine', 'sacrifice', 'passive', 'text']
  for (const card of release.cards) {
    if (!hasOnlyKeys(card, ['id', 'name', 'kind', 'flagship', 'data']) || !hasOnlyKeys(card.data, dataFields)) {
      initialError(`Unknown card data field: ${card.id}`)
    }
  }
  for (const preset of release.presets) {
    if (!hasOnlyKeys(preset, ['id', 'name', 'entries']) ||
        preset.entries.some(entry => !hasOnlyKeys(entry, ['cardId', 'quantity']))) {
      initialError(`Unknown preset data field: ${preset.id}`)
    }
  }
  for (const { name, faceText } of legacyCards) {
    if (byName.get(name)?.data.text !== faceText) initialError(`Card face differs from its source: ${name}`)
  }
  validateLibrary(release)
  const included = initialPresets.filter(preset => preset.included)
  const byId = new Map(release.presets.map(preset => [preset.id, preset.name]))
  if (byId.size !== included.length || included.some(({ id, name }) => byId.get(id) !== name)) {
    initialError('Unexpected initial preset list')
  }
}

/** Canonical content for comparing a sealed catalog read with the bundled release. */
function releaseContent(release: Release): string {
  const compare = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0
  const compareId = (a: { id: string }, b: { id: string }) => compare(a.id, b.id)
  return JSON.stringify({
    ...release, cards: [...release.cards].sort(compareId), presets: [...release.presets].sort(compareId),
  }, (_key, value) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return value
    return Object.fromEntries(Object.entries(value).sort(([a], [b]) => compare(a, b)))
  })
}

/** Bootstrap exactly one sealed initial release. A failed write can be retried by the caller. */
export async function prepareInitialRelease(
  release: Release,
  openStorage: () => Promise<CatalogStorage> = openCatalogStorage,
): Promise<Release> {
  const candidate = structuredClone(release)
  validateInitialRelease(candidate)
  const storage = await openStorage()
  try {
    if (!await storage.catalog.getRelease(initialReleaseId)) {
      try {
        await storage.writeRelease(candidate)
      } catch (error) {
        if (!(error instanceof CatalogStorageError) || error.code !== 'release-exists') throw error
      }
    }
    const committed = await storage.catalog.getRelease(initialReleaseId)
    if (!committed || releaseContent(committed) !== releaseContent(candidate)) {
      initialError('Stored initial release does not match the bundled release')
    }
    return committed
  } finally {
    await storage.close()
  }
}
