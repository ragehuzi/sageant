import { getVariantStock, setVariantOnHand } from './api.js'

// Selling takes stock out: when an order is completed, each product line lowers the variant's on-hand stock
// by the quantity sold. The API doesn't do this itself (API.md: orders do not change stock), so it is done
// here with PATCH /variants/{id}/stock. Items that aren't a product variant ("Other item") are skipped.

// Quantity per variant (the same variant on two lines is added up).
function needs(items) {
  const map = new Map()
  for (const i of items ?? []) {
    if (i.variantId == null) continue
    const row = map.get(i.variantId) ?? { variantId: i.variantId, sku: i.sku || `variant ${i.variantId}`, qty: 0 }
    row.qty += i.quantity
    map.set(i.variantId, row)
  }
  return [...map.values()]
}

// Takes the stock out. Checks every variant first (nothing changes if one is short), then writes; if a write
// fails part-way the ones already written are put back. Returns `undo()` to restore all of it.
export async function takeStock(items) {
  const rows = needs(items)
  const read = await Promise.all(rows.map((r) => getVariantStock(r.variantId, r.sku)))
  const short = rows.filter((r, i) => read[i].available < r.qty)
  if (short.length) {
    throw new Error(`Not enough stock for ${short.map((r) => `${r.sku} (need ${r.qty}, have ${read[rows.indexOf(r)].available})`).join(', ')}. Add stock first, or change the quantities.`)
  }

  const done = []
  const undo = async () => {
    await Promise.allSettled(done.map((d) => setVariantOnHand(d.variantId, d.before)))
  }
  try {
    for (let i = 0; i < rows.length; i += 1) {
      await setVariantOnHand(rows[i].variantId, read[i].onHand - rows[i].qty)
      done.push({ variantId: rows[i].variantId, before: read[i].onHand })
    }
  } catch (err) {
    await undo()
    throw new Error(`Stock couldn't be updated, so the order was not completed. ${err.message}`)
  }
  return undo
}
