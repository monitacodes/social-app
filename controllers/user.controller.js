import User from '../models/user.model.js'
import Post from '../models/post.model.js'
import { apiError } from '../utils/api-error.js'
import { findOrFail } from '../utils/find-or-fail.js'
import {
  readPageOptions,
  buildPageInfo,
  readSortOption,
  buildSearchFilter
} from '../utils/query-options.js'

// The orders a caller may ask for, and what each means to MongoDB. Listing them
// here rather than reading ?sort= directly stops a caller ordering by any field.
const USER_SORTS = {
  newest: { createdAt: -1 },
  oldest: { createdAt: 1 },
  name: { name: 1 }
}

// GET /users — everyone, newest first, with optional search and paging.
// ?q= matches part of a name or email, case-insensitively.
export const listUsers = async (req, res) => {
  const { page, limit, skip } = readPageOptions(req.query)
  const sort = readSortOption(req.query, USER_SORTS, 'newest')
  const filter = buildSearchFilter(req.query.q, ['name', 'email']) ?? {}

  // Counting and fetching are independent, so they run at the same time rather
  // than one after the other.
  const [users, total] = await Promise.all([
    User.find(filter).sort(sort).skip(skip).limit(limit),
    User.countDocuments(filter)
  ])

  res.json({
    data: users,
    pageInfo: buildPageInfo({ page, limit, total })
  })
}

// GET /users/top — the most prolific authors, most published posts first.
//
// The ranking lives in the posts collection, not the users one, so this is the
// first endpoint that cannot be answered by a find(). An aggregation pipeline
// hands MongoDB the whole job as a list of stages:
//
//   $match   keep published posts only — drafts should not earn a ranking
//   $group   collapse them into one row per author, counting as it goes
//   $sort    best first, with _id as a tiebreak so paging stays stable
//   $skip    \ page through the ranked rows *before* the join below, so the
//   $limit   / lookup only runs for the handful of authors being returned
//   $lookup  fetch each author's user document
//   $unwind  turn the one-element array $lookup returns into an object
//   $project name the fields the response should carry, and drop the rest
export const listTopUsers = async (req, res) => {
  const { page, limit, skip } = readPageOptions(req.query)

  const ranking = Post.aggregate([
    { $match: { status: 'published' } },
    {
      $group: {
        _id: '$author',
        publishedPosts: { $sum: 1 },
        lastPublishedAt: { $max: '$publishedAt' }
      }
    },
    { $sort: { publishedPosts: -1, lastPublishedAt: -1, _id: 1 } },
    { $skip: skip },
    { $limit: limit },
    {
      $lookup: {
        from: User.collection.name,
        localField: '_id',
        foreignField: '_id',
        as: 'author'
      }
    },
    { $unwind: '$author' },
    {
      $project: {
        _id: 0,
        userId: '$_id',
        name: '$author.name',
        email: '$author.email',
        publishedPosts: 1,
        lastPublishedAt: 1
      }
    }
  ])

  // How many authors are in the ranking altogether, for pageInfo. The same two
  // opening stages, then a count instead of the sorting and joining.
  const counting = Post.aggregate([
    { $match: { status: 'published' } },
    { $group: { _id: '$author' } },
    { $count: 'total' }
  ])

  const [authors, totals] = await Promise.all([ranking, counting])

  res.json({
    data: authors,
    // $count emits no row at all when nothing matched, rather than a zero.
    pageInfo: buildPageInfo({ page, limit, total: totals[0]?.total ?? 0 })
  })
}

// GET /users/:id — one user, or a 404 if there is no such person.
export const getUser = async (req, res) => {
  const user = await findOrFail(User, req.params.id, 'User')

  res.json({ data: user })
}

// GET /users/:id/posts — everything this person has written.
//
// This answers the same question as /posts?userId=, but from the user's side,
// which is the shape a profile page wants. Drafts are included only when the
// caller asks for them with ?status=draft.
export const listUserPosts = async (req, res) => {
  const user = await findOrFail(User, req.params.id, 'User')
  const { page, limit, skip } = readPageOptions(req.query)

  const filter = { author: user._id }
  if (req.query.status) {
    filter.status = req.query.status
  }

  const [posts, total] = await Promise.all([
    Post.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Post.countDocuments(filter)
  ])

  res.json({
    data: { author: { id: user._id, name: user.name }, posts },
    pageInfo: buildPageInfo({ page, limit, total })
  })
}

// GET /users/:id/stats — how active this person has been.
//
// Counts that the database works out itself; no documents travel over the
// network, which is why this stays fast as the collections grow.
export const getUserStats = async (req, res) => {
  const user = await findOrFail(User, req.params.id, 'User')

  const [publishedPosts, draftPosts] = await Promise.all([
    Post.countDocuments({ author: user._id, status: 'published' }),
    Post.countDocuments({ author: user._id, status: 'draft' })
  ])

  res.json({
    data: {
      userId: user._id,
      name: user.name,
      memberSince: user.createdAt,
      publishedPosts,
      draftPosts,
      totalPosts: publishedPosts + draftPosts
    }
  })
}

// POST /users — register a new person.
//
// Answers 201 Created rather than 200, and includes the new record so the
// caller does not have to fetch it back to learn its id.
export const createUser = async (req, res) => {
  const { name, email, bio } = req.body

  const user = await User.create({ name, email, bio })

  res.status(201).json({
    message: 'New user created',
    data: user
  })
}

// PATCH /users/:id — change a name or bio.
//
// Email is handled by its own endpoint below, because changing it can collide
// with another account and deserves its own error message.
export const updateUser = async (req, res) => {
  const { name, bio } = req.body

  const user = await User.findByIdAndUpdate(
    req.params.id,
    { name, bio },
    // `returnDocument: 'after'` hands back the document as it is once the change
    // has been applied, rather than as it was before. `runValidators` re-applies
    // the schema rules, which an update skips by default — without it a name
    // could be shortened past the 3-character minimum that creating the same
    // user would have rejected.
    { returnDocument: 'after', runValidators: true }
  )

  if (!user) {
    throw apiError(404, 'User not found')
  }

  res.json({
    message: 'User updated',
    data: user
  })
}

// PATCH /users/:id/email — change an email address.
//
// Kept separate from the general update so that "somebody already has this
// address" is a distinct, obvious outcome rather than a surprise buried in a
// general-purpose endpoint.
export const updateUserEmail = async (req, res) => {
  const { email } = req.body

  if (!email) {
    throw apiError(400, 'An email address is required')
  }

  const user = await findOrFail(User, req.params.id, 'User')

  user.email = email
  // Saving the document (rather than using findByIdAndUpdate) runs the schema's
  // validators on the way through. A duplicate address still fails at the
  // database's unique index, and the shared error handler reports it as a 400.
  await user.save()

  res.json({
    message: 'Email updated',
    data: user
  })
}

// DELETE /users/:id — remove a person and everything they wrote.
//
// Deleting the user on its own would leave their posts behind, each pointing at
// an author id that no longer resolves. The clean-up happens here, in one place,
// so no endpoint further on has to cope with a post that has no author.
export const deleteUser = async (req, res) => {
  const user = await findOrFail(User, req.params.id, 'User')

  const removedPosts = await Post.deleteMany({ author: user._id })
  await user.deleteOne()

  res.json({
    message: 'User deleted',
    data: {
      deletedPosts: removedPosts.deletedCount
    }
  })
}
