import User from '../models/user.model.js'
import Post from '../models/post.model.js'
import { apiError } from '../utils/api-error.js'
import { buildSearchFilter } from '../utils/query-options.js'

const DEFAULT_LIMIT = 5
const MAX_LIMIT = 25

// Which author fields are safe to embed. Same list the posts controller uses.
const AUTHOR_FIELDS = 'name email'

// GET /search?q= — one query, both resources.
//
// This is a *preview*, not a paged list: it answers the "search-as-you-type"
// question with a handful of each kind of match plus a total, so a client can
// show "3 people, 41 posts" and link to /users?q= or /posts?q= for the rest.
// That is why it takes ?limit= but no ?page=.
export const search = async (req, res) => {
  const searchTerm = req.query.q?.trim()

  if (!searchTerm) {
    throw apiError(400, 'A search term is required — try /search?q=ada')
  }

  const requestedLimit = Number.parseInt(req.query.limit, 10)
  const limit = Number.isNaN(requestedLimit)
    ? DEFAULT_LIMIT
    : Math.min(MAX_LIMIT, Math.max(1, requestedLimit))

  const userFilter = buildSearchFilter(searchTerm, ['name', 'email'])

  // Only published posts are searchable. A draft is private to its author, and
  // this endpoint has no way of knowing who is asking.
  const postFilter = {
    status: 'published',
    ...buildSearchFilter(searchTerm, ['content'])
  }

  // Four independent queries, so they run together rather than one after another.
  const [users, totalUsers, posts, totalPosts] = await Promise.all([
    User.find(userFilter).sort({ name: 1 }).limit(limit),
    User.countDocuments(userFilter),
    Post.find(postFilter).populate('author', AUTHOR_FIELDS).sort({ publishedAt: -1 }).limit(limit),
    Post.countDocuments(postFilter)
  ])

  res.json({
    data: {
      query: searchTerm,
      users,
      posts
    },
    counts: {
      users: totalUsers,
      posts: totalPosts,
      // How many of each are in this response, so a client can tell "all of
      // them" apart from "the first few".
      returned: { users: users.length, posts: posts.length },
      limit
    }
  })
}
