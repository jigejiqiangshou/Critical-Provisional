import { execFileSync } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { runInNewContext } from 'node:vm'
import { createServer } from 'vite'
import type { Card, DeckEntry, Preset, Release } from '../src/deck-catalog/catalog'
import type { BundledInitialRelease } from '../src/deck-catalog/initial-release'
import cardSources from '../src/deck-catalog/legacy-card-sources.json' with { type: 'json' }
import sources from '../src/deck-catalog/legacy-source-hashes.json' with { type: 'json' }

const root = fileURLToPath(new URL('../', import.meta.url))
const twoDimensional = 'quote/临界·模块化·2D版.html'
const threeDimensional = 'quote/临界·模块化·3D版.html'

interface LegacyPreset {
  readonly name: string
  readonly list: readonly string[]
  readonly line: number
}

async function readLegacyPresets(path: string): Promise<ReadonlyMap<string, LegacyPreset>> {
  const source = await readFile(new URL('../' + path, import.meta.url), 'utf8')
  const block = /^const DECKS = (\{\r?\n[\s\S]*?^\});/m.exec(source)
  if (!block) throw new Error(`Missing DECKS declaration: ${path}`)
  const presets = runInNewContext(`(${block[1]})`, Object.create(null), { timeout: 1000 }) as
    Record<string, { name?: unknown; list?: unknown }>
  const firstLine = source.slice(0, block.index).split('\n').length
  const locations = [...block[0].matchAll(/^\s{2}'([^']+)': \{/gm)]
  const entries = new Map<string, LegacyPreset>()
  for (const match of locations) {
    const key = match[1]
    const { name, list } = presets[key] ?? {}
    if (entries.has(key) || typeof name !== 'string' || !Array.isArray(list) ||
        list.some(value => typeof value !== 'string')) {
      throw new Error(`Invalid preset ${key} in ${path}`)
    }
    const line = firstLine + block[0].slice(0, match.index).split('\n').length - 1
    entries.set(key, { name, list: Array.from(list), line })
  }
  if (entries.size !== Object.keys(presets).length) throw new Error(`Unparsed preset in ${path}`)
  return entries
}

function mapEntries(list: readonly string[], ids: ReadonlyMap<string, string>): readonly DeckEntry[] {
  const quantities = new Map<string, number>()
  for (const name of list) {
    const id = ids.get(name)
    if (!id) throw new Error(`Unknown legacy preset card: ${name}`)
    quantities.set(id, (quantities.get(id) ?? 0) + 1)
  }
  return [...quantities].map(([cardId, quantity]) => ({ cardId, quantity }))
}

export async function buildBundledInitialRelease(): Promise<BundledInitialRelease> {
  execFileSync(process.execPath, ['scripts/inventory-legacy-effects.mjs', '--check'], { cwd: root })
  const [two, three] = await Promise.all([readLegacyPresets(twoDimensional), readLegacyPresets(threeDimensional)])
  // Use Vite for the same ?raw rules artifacts that ship in the host.
  const server = await createServer({
    root, configFile: false, appType: 'custom',
    optimizeDeps: { noDiscovery: true, include: [] },
    server: { middlewareMode: true },
  })
  try {
    const { buildInitialEffectCards } =
      await server.ssrLoadModule('/src/deck-catalog/effect-definitions.ts') as typeof import('../src/deck-catalog/effect-definitions')
    const { initialPresets, initialReleaseId, initialRulesVersion, validateInitialRelease } =
      await server.ssrLoadModule('/src/deck-catalog/initial-release.ts') as typeof import('../src/deck-catalog/initial-release')
    const { validateDeck } =
      await server.ssrLoadModule('/src/deck-catalog/deck-validation.ts') as typeof import('../src/deck-catalog/deck-validation')
    const auditedCards = buildInitialEffectCards()
    const cardsByName = new Map(auditedCards.map(card => [card.name, card]))
    const ids = new Map(auditedCards.map(card => [card.name, card.id]))
    const cards: Card[] = []
    const provenanceCards: BundledInitialRelease['provenance']['cards'][number][] = []
    for (const { name, line2d, line3d, faceLine, faceText, sourceDigest } of cardSources) {
      const card = cardsByName.get(name)
      if (!card) throw new Error(`Missing stable ID for ${name}`)
      cards.push({ ...card, data: { ...card.data, text: faceText } })
      provenanceCards.push({ cardId: card.id, name, line2d, line3d, faceLine, sourceDigest })
    }

    if (two.size !== initialPresets.length || three.size !== initialPresets.length) {
      throw new Error('Unexpected legacy preset count')
    }
    const presets: Preset[] = []
    const release: Release = { id: initialReleaseId, rulesVersion: initialRulesVersion, cards, presets }
    const provenancePresets: BundledInitialRelease['provenance']['presets'][number][] = []
    for (const { key, id, name, included } of initialPresets) {
      const a = two.get(key)
      const b = three.get(key)
      if (!a || !b || a.name !== name || b.name !== name || a.list.length !== b.list.length ||
          a.list.some((card, index) => card !== b.list[index])) {
        throw new Error(`Legacy preset differs across sources: ${key}`)
      }
      const entries = mapEntries(a.list, ids)
      const source = { id, key, name, line2d: a.line, line3d: b.line }
      if (included) {
        presets.push({ id, name, entries })
        provenancePresets.push({ ...source, entries })
      } else {
        const result = validateDeck(release, entries)
        const diagnostic = result.ok ? undefined : result.diagnostics[0]
        if (result.ok || result.diagnostics.length !== 1 || diagnostic?.code !== 'flagship-count' || diagnostic.actual !== 2) {
          throw new Error(`Unexpected validation result for excluded legacy preset: ${key}`)
        }
        provenancePresets.push({
          ...source,
          excluded: { code: diagnostic.code, expected: diagnostic.expected, actual: diagnostic.actual },
        })
      }
    }
    validateInitialRelease(release)
    return { release, provenance: { sources, cards: provenanceCards, presets: provenancePresets } }
  } finally {
    await server.close()
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.stdout.write(JSON.stringify(await buildBundledInitialRelease(), null, 2) + '\n')
}
