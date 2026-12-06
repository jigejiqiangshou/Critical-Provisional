/// <reference types="vite/client" />
import sqlite3InitModule from '@sqlite.org/sqlite-wasm'
import type { OpfsSAHPoolDatabase } from '@sqlite.org/sqlite-wasm'
import { CatalogStorageError } from './catalog-errors'
import type { CatalogStorageErrorCode, CatalogWorkerRequest, CatalogWorkerResponse } from './catalog'
import { getRelease, initialize, listReleases, writeRelease } from './catalog-database'

const port = self as unknown as Pick<MessagePort, 'onmessage' | 'postMessage'>
const lockName = 'critical-provisional:catalog-writer'
const SQLITE_FULL = 13
const SQLITE_CONSTRAINT = 19
let database: OpfsSAHPoolDatabase | undefined
let lease: Promise<void> | undefined
let releaseLock: (() => void) | undefined

function send(response: CatalogWorkerResponse) {
  port.postMessage(response)
}

function reportError(id: number, error: unknown) {
  const message = error instanceof Error ? error.message : String(error)
  if (error instanceof CatalogStorageError) {
    send({ id, ok: false, code: error.code, message })
    return
  }
  const result = typeof error === 'object' && error !== null && 'resultCode' in error
    && typeof error.resultCode === 'number' ? error.resultCode & 0xff : undefined
  let code: CatalogStorageErrorCode = 'storage-failed'
  if (result === SQLITE_FULL || (error instanceof DOMException && error.name === 'QuotaExceededError')
    || /(?:storage )?quota|disk is full/i.test(message)) {
    code = 'quota-exceeded'
  } else if (result === SQLITE_CONSTRAINT) {
    code = 'invalid-release'
  }
  send({ id, ok: false, code, message })
}

async function holdDatabase(onReady: () => void) {
  if (!navigator.locks || !navigator.storage?.getDirectory) {
    throw new CatalogStorageError('unavailable', 'Web Locks and OPFS are required to open the catalog')
  }
  await navigator.locks.request(lockName, { mode: 'exclusive', ifAvailable: true }, async (lock) => {
    if (!lock) throw new CatalogStorageError('occupied', 'Another app instance holds the catalog writer lock')
    const sqlite = await sqlite3InitModule()
    const pool = await sqlite.installOpfsSAHPoolVfs({
      name: 'critical-catalog-sahpool',
      directory: '.critical-provisional-catalog',
      preserveOnInitFailure: true,
    })
    try {
      const db = new pool.OpfsSAHPoolDb('/catalog.sqlite3')
      database = db
      initialize(db)
      const closed = new Promise<void>((resolve) => { releaseLock = resolve })
      onReady()
      await closed
    } finally {
      try {
        database?.close()
      } finally {
        database = undefined
        releaseLock = undefined
        pool.pauseVfs()
      }
    }
  })
}

port.onmessage = async ({ data: request }: MessageEvent<CatalogWorkerRequest>) => {
  const { id } = request
  try {
    if (request.operation === 'open') {
      if (lease) throw new CatalogStorageError('occupied', 'Catalog worker already has a writer lease')
      let opened = false
      lease = holdDatabase(() => {
        send({ id, ok: true, value: undefined })
        opened = true
      })
      try {
        await lease
      } catch (error) {
        if (!opened) throw error
        // After opening, close reports cleanup errors through its own request.
      } finally {
        lease = undefined
      }
      return
    }
    if (!database || !releaseLock) throw new CatalogStorageError('closed', 'Catalog storage is not open')
    switch (request.operation) {
      case 'close':
        releaseLock()
        await lease
        send({ id, ok: true, value: undefined })
        break
      case 'getRelease':
        send({ id, ok: true, value: getRelease(database, request.releaseId) })
        break
      case 'listReleases':
        send({ id, ok: true, value: listReleases(database) })
        break
      case 'writeRelease':
        writeRelease(database, request.release)
        send({ id, ok: true, value: undefined })
        break
    }
  } catch (error) {
    reportError(id, error)
  }
}
