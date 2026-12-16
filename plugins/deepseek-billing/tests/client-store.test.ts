import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { AccountRemote, AccountUpdate, WalletGroup } from '../src/client/account.ts'
import { BillingStore, type BillingStoreSnapshot } from '../src/client/store.ts'

interface StoreInternals {
  patch(patch: Partial<BillingStoreSnapshot>): void
  consumeAccountUpdate(update: AccountUpdate): void
}

const wallet: WalletGroup = { currency: 'USD', toppedUp: 41.76, granted: 0, total: 41.76 }

function accountRemote(getState: AccountRemote['getState']): AccountRemote {
  return {
    getState,
    async getBalance() {
      return { ok: true, value: null }
    },
  }
}

function storeWithReadyBalance(remote: AccountRemote): { store: BillingStore; internals: StoreInternals } {
  const store = new BillingStore({
    locale: { getSnapshot: () => ({ active: 'en' }) },
  })
  store.attachAccount(remote)
  const internals = store as unknown as StoreInternals
  internals.patch({
    accountState: 'ready',
    wallets: [wallet],
    accountUpdatedAt: 1_234,
  })
  return { store, internals }
}

test('a signed-out account update clears the wallet immediately', () => {
  const pending = new Promise<never>(() => {})
  const { store, internals } = storeWithReadyBalance(accountRemote(() => pending))

  internals.consumeAccountUpdate({
    type: 'credentials-changed',
    state: { status: 'signed-out' },
  })

  assert.equal(store.getSnapshot().accountState, 'signedOut')
  assert.deepEqual(store.getSnapshot().wallets, [])
  assert.equal(store.getSnapshot().accountUpdatedAt, null)
  assert.equal(store.getSnapshot().accountError, false)
})

test('a credential change clears the wallet and starts a fresh read', () => {
  let reads = 0
  const pending = new Promise<never>(() => {})
  const { store, internals } = storeWithReadyBalance(accountRemote(() => {
    reads += 1
    return pending
  }))

  internals.consumeAccountUpdate({
    type: 'credentials-changed',
    state: { status: 'credential-stored' },
  })

  assert.equal(store.getSnapshot().accountState, 'loading')
  assert.deepEqual(store.getSnapshot().wallets, [])
  assert.equal(reads, 1)
})

test('detaching the optional account clears its wallet and availability', () => {
  const pending = new Promise<never>(() => {})
  const { store } = storeWithReadyBalance(accountRemote(() => pending))

  store.detachAccount()

  assert.equal(store.getSnapshot().accountAvailable, false)
  assert.equal(store.getSnapshot().accountState, 'unavailable')
  assert.deepEqual(store.getSnapshot().wallets, [])
})
