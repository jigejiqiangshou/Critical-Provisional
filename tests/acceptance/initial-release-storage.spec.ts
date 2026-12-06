import { expect, test } from '@playwright/test'
import type { CatalogWorkerRequest, CatalogWorkerResponse, Release, ReleaseSummary } from '../../src/deck-catalog/catalog'

type CatalogOperation =
  | { operation: 'listReleases' }
  | { operation: 'getRelease'; releaseId: string }
  | { operation: 'writeRelease'; release: Release }

interface CatalogProbe {
  attempts: number
  error?: CatalogWorkerResponse
  request(operations: readonly CatalogOperation[]): Promise<unknown[]>
}

declare global {
  interface Window {
    initialReleaseStorageProbe: CatalogProbe
  }
}

test('retries an interrupted first release in OPFS and preserves prior releases offline', async ({ page, context }) => {
  const prior: Release = {
    id: 'prior-release',
    rulesVersion: '1',
    cards: [{ id: 'test:prior', name: '历史样本', kind: 'unit', flagship: false, data: { marker: 'preserve' } }],
    presets: [],
  }

  await page.addInitScript(() => {
    const RealWorker = window.Worker
    const send = RealWorker.prototype.postMessage
    let workerUrl: string | URL | undefined
    window.Worker = class extends RealWorker {
      constructor(url: string | URL, options?: WorkerOptions) {
        super(url, options)
        if (String(url).includes('sqlite.worker-')) workerUrl = url
      }
    }
    const probe: CatalogProbe = {
      attempts: 0,
      async request(operations) {
        if (!workerUrl) throw new Error('Missing production catalog worker')
        const worker = new RealWorker(workerUrl, { type: 'module' })
        let id = 0
        function request(operation: CatalogOperation | { operation: 'open' | 'close' }) {
          const current = ++id
          return new Promise((resolve, reject) => {
            worker.addEventListener('message', function receive(event: MessageEvent<CatalogWorkerResponse>) {
              if (event.data.id !== current) return
              worker.removeEventListener('message', receive)
              if (event.data.ok) resolve(event.data.value)
              else reject(new Error(event.data.message))
            })
            send.call(worker, { ...operation, id: current })
          })
        }
        try {
          await request({ operation: 'open' })
          const results = []
          for (const operation of operations) results.push(await request(operation))
          await request({ operation: 'close' })
          return results
        } finally {
          worker.terminate()
        }
      },
    }
    window.initialReleaseStorageProbe = probe
    RealWorker.prototype.postMessage = function (message: CatalogWorkerRequest, transfer?: Transferable[] | StructuredSerializeOptions) {
      if (message.operation === 'writeRelease') {
        probe.attempts++
        if (!sessionStorage.getItem('retry-initial-release')) {
          // The last INSERT fails in SQLite after earlier cards and presets have been written.
          const release = { ...message.release, presets: [...message.release.presets, message.release.presets[0]] }
          this.addEventListener('message', (event: MessageEvent<CatalogWorkerResponse>) => {
            if (event.data.id === message.id) probe.error = event.data
          })
          message = { ...message, release }
        }
      }
      return Reflect.apply(send, this, [message, transfer])
    }
  })

  await page.goto('/')
  const status = page.locator('#offline-status')
  await expect(status).toHaveAttribute('data-state', 'initial-release-unavailable')
  const failure = await page.evaluate(() => window.initialReleaseStorageProbe.error)
  expect(failure).toMatchObject({ ok: false, code: 'invalid-release', message: expect.stringMatching(/unique constraint/i) })
  const [empty] = await page.evaluate(() => window.initialReleaseStorageProbe.request([{ operation: 'listReleases' }]))
  expect(empty).toEqual([])

  await page.evaluate(async encoded => {
    await window.initialReleaseStorageProbe.request([{ operation: 'writeRelease', release: JSON.parse(encoded) }])
    sessionStorage.setItem('retry-initial-release', 'yes')
  }, JSON.stringify(prior))
  await page.reload()
  await expect(status).toHaveAttribute('data-state', 'ready')
  expect(await page.evaluate(() => window.initialReleaseStorageProbe.attempts)).toBe(1)
  const queries = [
    { operation: 'listReleases' },
    { operation: 'getRelease', releaseId: prior.id },
    { operation: 'getRelease', releaseId: 'initial:1' },
  ] as const satisfies readonly CatalogOperation[]
  const results = await page.evaluate(ops => window.initialReleaseStorageProbe.request(ops), queries)
  const [summaries, storedPrior, initial] = results as [ReleaseSummary[], Release, Release]
  expect(summaries).toEqual([{ id: 'initial:1', rulesVersion: '1' }, { id: prior.id, rulesVersion: prior.rulesVersion }])
  expect(storedPrior).toEqual(prior)
  expect(initial.cards).toHaveLength(129)
  expect(initial.presets).toHaveLength(4)

  await context.setOffline(true)
  await page.reload()
  await expect(status).toHaveAttribute('data-state', 'ready')
  expect(await page.evaluate(() => window.initialReleaseStorageProbe.attempts)).toBe(0)
  expect(await page.evaluate(ops => window.initialReleaseStorageProbe.request(ops), queries)).toEqual(results)
})
