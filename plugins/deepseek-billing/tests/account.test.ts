import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  defaultCurrency,
  groupWallets,
  isWalletCurrency,
  resolveInitialCurrency,
} from '../src/client/account.ts'

test('groups topped-up and bonus wallets per supported currency', () => {
  const groups = groupWallets({
    status: 'ready',
    value: [
      { currency: 'USD', balance: '10.50' },
      { currency: 'CNY', balance: '30.20' },
      { currency: 'USD', balance: '2.00' },
      { currency: 'EUR', balance: '9.00' },
      { currency: 'CNY', balance: 'not-a-number' },
    ],
    bonusWallets: [
      { currency: 'USD', balance: '1.25' },
      { currency: 'CNY', balance: '0.50' },
    ],
  })
  assert.deepEqual(groups, [
    { currency: 'USD', toppedUp: 12.5, granted: 1.25, total: 13.75 },
    { currency: 'CNY', toppedUp: 30.2, granted: 0.5, total: 30.7 },
  ])
})

test('returns no groups for failed, empty, or missing balances', () => {
  assert.deepEqual(groupWallets(null), [])
  assert.deepEqual(groupWallets(undefined), [])
  assert.deepEqual(groupWallets({ status: 'failed' }), [])
  assert.deepEqual(groupWallets({ status: 'ready' }), [])
})

test('chooses a predictable initial price currency', () => {
  assert.equal(defaultCurrency('zh'), 'CNY')
  assert.equal(defaultCurrency('zh-TW'), 'CNY')
  assert.equal(defaultCurrency('en'), 'USD')
  assert.equal(defaultCurrency('ja'), 'USD')
  assert.equal(resolveInitialCurrency('zh', null), 'CNY')
  assert.equal(resolveInitialCurrency('en', null), 'USD')
  assert.equal(resolveInitialCurrency('en', 'CNY'), 'CNY')
  assert.equal(resolveInitialCurrency('zh', 'EUR'), 'CNY')
  assert.equal(isWalletCurrency('USD'), true)
  assert.equal(isWalletCurrency('EUR'), false)
  assert.equal(isWalletCurrency(undefined), false)
})
