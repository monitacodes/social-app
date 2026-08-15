import User from '../models/user.model.js'
import Post from '../models/post.model.js'

const DAYS_IN_A_WEEK = 7
const MILLISECONDS_IN_A_DAY = 24 * 60 * 60 * 1000

// GET /stats — a summary of the whole platform in one call.
//
// Everything here is a count or a single field, worked out by the database
// itself. No documents travel over the network, so this stays fast however
// large the collections grow — which is the point of a dashboard endpoint.
export const getPlatformStats = async (req, res) => {
  const oneWeekAgo = new Date(Date.now() - DAYS_IN_A_WEEK * MILLISECONDS_IN_A_DAY)

  const [users, publishedPosts, draftPosts, postsThisWeek, mostRecent] = await Promise.all([
    User.countDocuments(),
    Post.countDocuments({ status: 'published' }),
    Post.countDocuments({ status: 'draft' }),
    Post.countDocuments({ createdAt: { $gte: oneWeekAgo } }),
    // The single most recently published post, asked for as one field rather
    // than a whole document.
    Post.findOne({ status: 'published' }).sort({ publishedAt: -1 }).select('publishedAt')
  ])

  res.json({
    data: {
      users,
      posts: {
        total: publishedPosts + draftPosts,
        published: publishedPosts,
        drafts: draftPosts
      },
      postsThisWeek,
      lastPublishedAt: mostRecent?.publishedAt ?? null,
      generatedAt: new Date().toISOString()
    }
  })
}
