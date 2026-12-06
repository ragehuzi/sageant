// Categories form a tree: "Laptops › Gaming". Shown depth-first, each indented under its parent.
export function flatten(categories) {
  const kids = new Map()
  for (const c of categories) {
    const list = kids.get(c.parentCategoryId ?? null) ?? []
    list.push(c)
    kids.set(c.parentCategoryId ?? null, list)
  }
  const out = []
  const walk = (parent, depth) =>
    (kids.get(parent) ?? [])
      .sort((a, b) => a.categoryName.localeCompare(b.categoryName))
      .forEach((c) => {
        out.push({ ...c, depth })
        if (depth < 12) walk(c.categoryId, depth + 1)
      })
  walk(null, 0)
  return out
}

// The category and everything inside it (a category can't be moved into itself).
export function descendantsOf(categories, id) {
  const ids = new Set([id])
  for (let grew = true; grew; ) {
    grew = false
    for (const c of categories) {
      if (c.parentCategoryId != null && ids.has(c.parentCategoryId) && !ids.has(c.categoryId)) {
        ids.add(c.categoryId)
        grew = true
      }
    }
  }
  return ids
}

// "Laptops › Gaming" for every category id.
export function pathLabels(categories) {
  const byId = new Map(categories.map((c) => [c.categoryId, c]))
  const label = new Map()
  for (const c of categories) {
    const names = []
    for (let cur = c, g = 0; cur && g < 20; cur = byId.get(cur.parentCategoryId), g += 1) names.unshift(cur.categoryName)
    label.set(c.categoryId, names.join(' › '))
  }
  return label
}

// Products in each category including everything inside its sub-categories:
// Map(categoryId -> { own, total }). The API's `productCount` only counts a category's own products.
export function productTotals(categories) {
  const out = new Map(categories.map((c) => [c.categoryId, { own: c.productCount ?? 0, total: c.productCount ?? 0 }]))
  const parentOf = new Map(categories.map((c) => [c.categoryId, c.parentCategoryId ?? null]))
  for (const c of categories) {
    // add this category's own products to every ancestor (guarded against a loop)
    let up = parentOf.get(c.categoryId)
    for (let guard = 0; up != null && guard < 20; guard += 1) {
      const a = out.get(up)
      if (a) a.total += c.productCount ?? 0
      up = parentOf.get(up)
    }
  }
  return out
}
