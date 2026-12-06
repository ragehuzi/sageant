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
