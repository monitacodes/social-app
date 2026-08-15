import Post, { POST_STATUSES } from '../models/post.model.js'
import User from '../models/user.model.js'
import { apiError } from '../utils/api-error.js'
import { findOrFail } from '../utils/find-or-fail.js'
import {
  readPageOptions,
  buildPageInfo,
  readSortOption,
  buildSearchFilter
} from '../utils/query-options.js'

const POST_SORTS = {
  newest: { createdAt: -1 },
  oldest: { createdAt: 1 },
  recentlyPublished: { publishedAt: -1 }
}

// Which author fields are safe to embed in a response. Without this second
// argument, populate would attach the whole user document to every post.
const AUTHOR_FIELDS = 'name email'

// GET /posts — every post, with filters stacked on top of each other.
//
// ?userId= narrows to one author, ?status= to drafts or published, and ?q=
// searches the text. Each is optional, and they combine, so one endpoint
// answers "Ada's drafts mentioning mongoose" without any special-casing.
export const listPosts = async (req, res) => {
  const { page, limit, skip } = readPageOptions(req.query)
  const sort = readSortOption(req.query, POST_SORTS, 'newest')

  const filter = {}

  if (req.query.userId) {
    filter.author = req.query.userId
  }

  if (req.query.status) {
    if (!POST_STATUSES.includes(req.query.status)) {
      throw apiError(400, `Status must be one of: ${POST_STATUSES.join(', ')}`)
    }
    filter.status = req.query.status
  }

  const searchFilter = buildSearchFilter(req.query.q, ['content'])
  if (searchFilter) {
    Object.assign(filter, searchFilter)
  }

  const [posts, total] = await Promise.all([
    Post.find(filter).populate('author', AUTHOR_FIELDS).sort(sort).skip(skip).limit(limit),
    Post.countDocuments(filter)
  ])

  res.json({
    data: posts,
    pageInfo: buildPageInfo({ page, limit, total })
  })
}

// GET /posts/feed — what a visitor sees: published posts only, newest first.
//
// Its route is declared before /posts/:id, because Express matches routes in the
// order they are registered and /:id would happily treat "feed" as an id.
export const getFeed = async (req, res) => {
  const { page, limit, skip } = readPageOptions(req.query)

  const filter = { status: 'published' }

  const [posts, total] = await Promise.all([
    Post.find(filter)
      .populate('author', AUTHOR_FIELDS)
      .sort({ publishedAt: -1 })
      .skip(skip)
      .limit(limit),
    Post.countDocuments(filter)
  ])

  res.json({
    data: posts,
    pageInfo: buildPageInfo({ page, limit, total })
  })
}

// GET /posts/random — one published post, chosen at random.
//
// $sample lets MongoDB pick the row. The obvious alternatives are both worse:
// counting and then skipping a random number runs two queries and scans, and
// fetching everything to pick one in Node moves the whole collection over the
// network to throw almost all of it away.
export const getRandomPost = async (req, res) => {
  const [post] = await Post.aggregate([
    { $match: { status: 'published' } },
    { $sample: { size: 1 } }
  ])

  if (!post) {
    throw apiError(404, 'There are no published posts yet')
  }

  // An aggregation returns plain objects rather than documents, so populate()
  // is not available on the result. Model.populate() fills one in afterwards.
  await Post.populate(post, { path: 'author', select: AUTHOR_FIELDS })

  res.json({ data: post })
}

// GET /posts/:id — one post with its author expanded.
export const getPost = async (req, res) => {
  const post = await Post.findById(req.params.id).populate('author', AUTHOR_FIELDS)

  if (!post) {
    throw apiError(404, 'Post not found')
  }

  res.json({ data: post })
}

// GET /posts/:id/related — more from the same author.
//
// The post itself is excluded with $ne, so a post with no siblings returns an
// empty list rather than pointing back at the page you are already on. Drafts
// stay out: they are not public, and this reads as a "read next" strip.
export const listRelatedPosts = async (req, res) => {
  const post = await findOrFail(Post, req.params.id, 'Post')
  const { page, limit, skip } = readPageOptions(req.query)

  const filter = {
    author: post.author,
    status: 'published',
    _id: { $ne: post._id }
  }

  const [posts, total] = await Promise.all([
    Post.find(filter)
      .populate('author', AUTHOR_FIELDS)
      .sort({ publishedAt: -1 })
      .skip(skip)
      .limit(limit),
    Post.countDocuments(filter)
  ])

  res.json({
    data: posts,
    pageInfo: buildPageInfo({ page, limit, total })
  })
}

// POST /posts — write a post.
//
// The author is checked first: the schema only guarantees that `author` looks
// like an id, not that anybody has it, so without this a post could be filed
// under a user who does not exist. New posts start as drafts.
export const createPost = async (req, res) => {
  const { content, author, status } = req.body

  const existingAuthor = await findOrFail(User, author, 'User')

  const post = await Post.create({
    content,
    author: existingAuthor._id,
    status: status ?? 'draft',
    publishedAt: status === 'published' ? new Date() : null
  })

  res.status(201).json({
    message: `Post created by ${existingAuthor.name}`,
    data: post
  })
}

// PATCH /posts/:id — edit the text. The author cannot be reassigned.
export const updatePost = async (req, res) => {
  const { content } = req.body

  const post = await Post.findByIdAndUpdate(
    req.params.id,
    { content },
    // Return the post as it is after the edit, and re-check the schema rules —
    // an update skips them unless asked.
    { returnDocument: 'after', runValidators: true }
  ).populate('author', AUTHOR_FIELDS)

  if (!post) {
    throw apiError(404, 'Post not found')
  }

  res.json({
    message: 'Post updated',
    data: post
  })
}

// POST /posts/:id/publish — make a draft visible in the feed.
//
// Publishing an already-published post is refused rather than ignored: it means
// the caller believed something about the post that was not true, and 409
// Conflict is the code for "the thing exists, but not in the state you assumed".
export const publishPost = async (req, res) => {
  const post = await findOrFail(Post, req.params.id, 'Post')

  if (post.status === 'published') {
    throw apiError(409, 'That post is already published')
  }

  post.status = 'published'
  post.publishedAt = new Date()
  await post.save()

  res.json({
    message: 'Post published',
    data: post
  })
}

// POST /posts/:id/unpublish — pull a post back to draft.
export const unpublishPost = async (req, res) => {
  const post = await findOrFail(Post, req.params.id, 'Post')

  if (post.status === 'draft') {
    throw apiError(409, 'That post is already a draft')
  }

  post.status = 'draft'
  post.publishedAt = null
  await post.save()

  res.json({
    message: 'Post unpublished',
    data: post
  })
}

// DELETE /posts/:id — remove a post.
export const deletePost = async (req, res) => {
  const post = await findOrFail(Post, req.params.id, 'Post')

  await post.deleteOne()

  res.json({
    message: 'Post deleted',
    data: { deletedPostId: post._id }
  })
}
