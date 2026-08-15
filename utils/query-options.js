// Helpers shared by every list endpoint: paging, sorting, and text search.
// Keeping them here means /users and /posts behave the same way, so a client
// learns the rules once.

const DEFAULT_LIMIT = 20
const MAX_LIMIT = 100

// Reads ?page= and ?limit= and turns them into numbers safe to hand to MongoDB.
//
// Anything nonsensical (0, -5, "abc", 5000) is clamped rather than rejected, so
// a mistyped URL still returns a sensible page instead of an error. `skip` is
// how many documents to step over to reach the requested page.
export function readPageOptions(query) {
  const requestedPage = Number.parseInt(query.page, 10)
  const requestedLimit = Number.parseInt(query.limit, 10)

  const page = Number.isNaN(requestedPage) ? 1 : Math.max(1, requestedPage)
  const limit = Number.isNaN(requestedLimit)
    ? DEFAULT_LIMIT
    : Math.min(MAX_LIMIT, Math.max(1, requestedLimit))

  return { page, limit, skip: (page - 1) * limit }
}

// Describes the page that was returned, so a client knows whether to ask for more.
export function buildPageInfo({ page, limit, total }) {
  const totalPages = Math.max(1, Math.ceil(total / limit))

  return {
    page,
    limit,
    total,
    totalPages,
    hasNextPage: page < totalPages,
    hasPreviousPage: page > 1
  }
}

// Translates a ?sort= value into a Mongoose sort object.
//
// The allowed values are listed by each controller rather than taken from the
// URL directly: passing raw user input to .sort() would let a caller order by
// any field in the collection, including ones we never meant to expose.
export function readSortOption(query, allowedSorts, fallbackKey) {
  return allowedSorts[query.sort] ?? allowedSorts[fallbackKey]
}

// Escapes the characters that have a special meaning inside a regular
// expression, so a search for "a.b" looks for that literal text rather than
// treating the dot as "any character".
export function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

// Builds a case-insensitive "contains" filter across one or more fields.
// Returns null when there is nothing to search for, so callers can skip it.
export function buildSearchFilter(searchTerm, fields) {
  if (!searchTerm || !searchTerm.trim()) {
    return null
  }

  const pattern = new RegExp(escapeRegex(searchTerm.trim()), 'i')

  return { $or: fields.map((field) => ({ [field]: pattern })) }
}
