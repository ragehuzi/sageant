// Checks how specifications / attributes (PostgreSQL JSONB) behave end to end, without a browser.
//
//   Offline checks always run (the frontend's own row logic from src/features/inventory/pairs.js).
//   Online checks run when both variables are set:
//     SAGEANT_BASE_URL   e.g. https://localhost:7232  (no trailing /api)
//     SAGEANT_TOKEN      an organisation (owner) token
//   For the local self-signed certificate also set NODE_TLS_REJECT_UNAUTHORIZED=0.
//
//   node scripts/verify-jsonb-rows.mjs
//
// The online part creates one product + one variant, reads them back, clears the specifications,
// then deletes the variant and the product (variant first: a product with variants answers 409).
import assert from 'node:assert/strict'
import { fromRows, newRow, orderedEntries, sameObject, toRows } from '../src/features/inventory/pairs.js'

let passed = 0
const ok = (name, fn) => {
  fn()
  passed += 1
  console.log(`  PASS  ${name}`)
}

console.log('Offline: row logic')
const typed = { Zeta: '1', Alpha: '2', Brand: 'X' }

ok('C: order is chosen by the app (Brand first, then A to Z), whatever order the API sends', () => {
  const a = orderedEntries({ Zeta: '1', Alpha: '2', Brand: 'X' }, 'specifications').map((e) => e[0])
  const b = orderedEntries({ Brand: 'X', Zeta: '1', Alpha: '2' }, 'specifications').map((e) => e[0])
  assert.deepEqual(a, ['Brand', 'Alpha', 'Zeta'])
  assert.deepEqual(b, a)
})
ok('C: common headers keep their listed order, ignoring case', () => {
  const keys = orderedEntries({ storage: '1TB', ram: '8GB', Zed: 'z', brand: 'X', processor: 'i5' }, 'specifications').map((e) => e[0])
  assert.deepEqual(keys, ['brand', 'processor', 'ram', 'storage', 'Zed'])
})
ok('D: same keys and values in another order = no change', () => {
  assert.equal(sameObject({ Alpha: '2', Brand: 'X', Zeta: '1' }, typed), true)
})
ok('D: a changed value, a renamed header, an added or removed row = change', () => {
  assert.equal(sameObject(typed, { ...typed, Zeta: '9' }), false)
  assert.equal(sameObject(typed, { Zed: '1', Alpha: '2', Brand: 'X' }), false)
  assert.equal(sameObject(typed, { ...typed, Extra: '1' }), false)
  assert.equal(sameObject(typed, { Alpha: '2', Brand: 'X' }), false)
  assert.equal(sameObject(typed, {}), false)
  assert.equal(sameObject({}, {}), true)
})
ok('D: reordering rows rebuilds an object that is "no change"', () => {
  const rows = toRows(typed, 'specifications').reverse()
  assert.equal(sameObject(typed, fromRows(rows).object), true)
})
ok('A: values are trimmed text, empty rows skipped', () => {
  const { object } = fromRows([newRow(' RAM ', ' 16GB '), newRow('', ''), newRow('Colour', 'Black')])
  assert.deepEqual(object, { RAM: '16GB', Colour: 'Black' })
  assert.ok(Object.values(object).every((v) => typeof v === 'string'))
})
ok('A: half-filled rows are blocked', () => {
  assert.ok(fromRows([newRow('RAM', '')]).error)
  assert.ok(fromRows([newRow('', '16GB')]).error)
})
ok('B: a repeated header is blocked ignoring case', () => {
  assert.ok(fromRows([newRow('RAM', '8GB'), newRow('ram', '16GB')]).error)
})
ok('E: removing every row gives {} (clears), and {} against saved rows is a change', () => {
  const { object } = fromRows([])
  assert.deepEqual(object, {})
  assert.equal(sameObject(typed, object), false)
})
ok('E: renaming a header gives a full new object without the old header', () => {
  const rows = toRows(typed, 'specifications').map((r) => (r.key === 'Zeta' ? { ...r, key: 'Omega' } : r))
  const { object } = fromRows(rows)
  assert.deepEqual(object, { Brand: 'X', Alpha: '2', Omega: '1' })
  assert.equal('Zeta' in object, false)
})
ok('G: missing, null, array or string input means no rows; non-text values are shown as text', () => {
  for (const bad of [undefined, null, [], ['a'], 'text', 5]) assert.deepEqual(toRows(bad), [])
  const rows = toRows({ A: 16, B: true, C: null, D: { x: 1 } }, 'specifications')
  assert.deepEqual(rows.map((r) => r.value), ['16', 'true', '', '{"x":1}'])
})
ok('G: a header like "__proto__" is kept, not dropped', () => {
  const { object } = fromRows([newRow('__proto__', 'x')])
  assert.equal(Object.keys(object).length, 1)
})

console.log(`Offline: ${passed} passed`)

const base = process.env.SAGEANT_BASE_URL?.replace(/\/+$/, '')
const token = process.env.SAGEANT_TOKEN
if (!base || !token) {
  console.log('\nOnline checks skipped: set SAGEANT_BASE_URL and SAGEANT_TOKEN to run them against the API.')
  process.exit(0)
}

const api = async (path, { method = 'GET', body } = {}) => {
  const res = await fetch(`${base}/api/sageant${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  })
  const text = await res.text()
  let data = null
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    data = text
  }
  if (!res.ok) throw Object.assign(new Error(`${method} ${path} -> ${res.status} ${data?.message ?? text}`), { status: res.status })
  return data
}

const stamp = Date.now()
const title = `zz-jsonb-test-${stamp}`
let productId = null
let variantId = null
console.log(`\nOnline: ${base}`)
try {
  // 1. create
  const product = await api('/products', { method: 'POST', body: { title, status: 'ACTIVE', specifications: { Zeta: '1', Alpha: '2', Brand: 'X' } } })
  productId = product.productId
  console.log(`  1. created product ${productId}; POST returned specifications keys: ${Object.keys(product.specifications ?? {}).join(', ')}`)
  const variant = await api(`/products/${productId}/variants`, {
    method: 'POST',
    body: { sku: `ZZ-JSONB-${stamp}`, price: 1, attributes: { RAM: '8GB', Colour: 'Black' } },
  })
  variantId = variant.variantId
  console.log(`     created variant ${variantId}; POST returned attributes keys: ${Object.keys(variant.attributes ?? {}).join(', ')}`)

  // 2. read back
  const find = async () => (await api(`/products?search=${encodeURIComponent(title)}&status=ACTIVE`)).items.find((p) => p.productId === productId)
  const got = await find()
  assert.ok(got, 'the product was not found by GET /products?search=')
  const specKeys = Object.keys(got.specifications)
  const attrKeys = Object.keys(got.variants[0].attributes)
  console.log(`  2. GET returned specification keys in this order: ${specKeys.join(', ')}  (typed: Zeta, Alpha, Brand)`)
  console.log(`     GET returned attribute keys in this order:     ${attrKeys.join(', ')}  (typed: RAM, Colour)`)
  console.log(`     the form shows specifications as: ${orderedEntries(got.specifications, 'specifications').map((e) => e[0]).join(', ')}`)
  console.log(`     the form shows attributes as:     ${orderedEntries(got.variants[0].attributes, 'attributes').map((e) => e[0]).join(', ')}`)
  assert.deepEqual(got.specifications, typed, 'specification values changed')
  assert.deepEqual(got.variants[0].attributes, { RAM: '8GB', Colour: 'Black' }, 'attribute values changed')
  assert.equal(sameObject(got.specifications, typed), true, 'order alone must not count as a change')
  assert.equal(sameObject(got.variants[0].attributes, { Colour: 'Black', RAM: '8GB' }), true)
  assert.deepEqual(orderedEntries(got.specifications, 'specifications').map((e) => e[0]), ['Brand', 'Alpha', 'Zeta'])
  console.log('     PASS  same values, order-independent comparison, app order Brand, Alpha, Zeta')

  // 3. clear
  const cleared = await api(`/products/${productId}`, { method: 'PATCH', body: { specifications: {} } })
  const after = await find()
  console.log(`  3. PATCH {} returned: ${JSON.stringify(cleared.specifications)}; GET now returns: ${JSON.stringify(after.specifications)}`)
  assert.deepEqual(after.specifications, {})
  assert.equal(toRows(after.specifications, 'specifications').length, 0)
  console.log('     PASS  specifications cleared to {} and the form would show the empty state')
} catch (err) {
  console.error(`  FAIL  ${err.message}`)
  process.exitCode = 1
} finally {
  // 4. clean up, variant first
  try {
    if (variantId) await api(`/variants/${variantId}`, { method: 'DELETE' })
    if (productId) await api(`/products/${productId}`, { method: 'DELETE' })
    console.log(`  4. deleted variant ${variantId ?? '-'} and product ${productId ?? '-'}`)
  } catch (err) {
    console.error(`  CLEANUP FAILED: ${err.message}. Delete product ${productId} / variant ${variantId} by hand.`)
    process.exitCode = 1
  }
}
