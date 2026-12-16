import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { AccountRemote, AccountUpdate, WalletGroup } from '../src/client/account.ts'
import { BillingStore, type BillingStoreSnapshot } from '../src/client/store.ts'

interface StoreInternals {
  patch(patch: Partial<BillingStoreSnapshot>): void
  consumeAccountUpdate(update: AccountUpdate): void
  retained: number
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
  internals.retained = 1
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

test('explicitly choosing the auto-selected currency pins it', () => {
  const store = new BillingStore({
    locale: { getSnapshot: () => ({ active: 'zh' }) },
  })
  const internals = store as unknown as {
    autoCurrency(wallets: WalletGroup[]): string | null
  }
  assert.equal(store.getSnapshot().currency, 'CNY')
  store.setCurrency('CNY')
  assert.equal(internals.autoCurrency([wallet]), null)
})

test('starts the account watch before a dock is retained', async () => {
  const store = new BillingStore({
    locale: { getSnapshot: () => ({ active: 'en' }) },
  })
  let watches = 0
  const remote: AccountRemote = {
    async getState() {
      return { ok: true, value: { status: 'credential-stored' } }
    },
    async getBalance() {
      return { ok: true, value: null }
    },
    watch(signal) {
      watches += 1
      return (async function* (): AsyncIterable<AccountUpdate> {
        yield { type: 'snapshot', state: { status: 'credential-stored' } }
        await new Promise<void>(resolve => {
          if (signal.aborted) resolve()
          else signal.addEventListener('abort', () => resolve(), { once: true })
        })
      })()
    },
  }

  store.attachAccount(remote)
  await new Promise(resolve => setTimeout(resolve, 0))
  assert.equal(watches, 1)
  store.detachAccount()
  await new Promise(resolve => setTimeout(resolve, 0))
})
