import mongoose from 'mongoose'

// The two states a post can be in. Keeping them in one exported array means the
// schema, the controllers, and the query filters all agree on the spelling.
export const POST_STATUSES = ['draft', 'published']

// A post is a piece of writing by one user. New posts start life as a draft and
// become visible in the feed only once they are published.
const postSchema = new mongoose.Schema(
  {
    content: {
      type: String,
      required: [true, 'Post content is required'],
      trim: true,
      minlength: [30, 'A post must be at least 30 characters long'],
      maxlength: [1000, 'A post must be at most 1000 characters long']
    },
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'A post needs an author'],
      // Posts are looked up by author on every profile page, so the database
      // keeps an index of this field to avoid scanning the whole collection.
      index: true
    },
    status: {
      type: String,
      enum: {
        values: POST_STATUSES,
        message: 'Status must be either draft or published'
      },
      default: 'draft'
    },
    // Null until the post is published. Kept separate from createdAt because a
    // post can be written long before it goes live.
    publishedAt: {
      type: Date,
      default: null
    }
  },
  { timestamps: true }
)

const Post = mongoose.model('Post', postSchema)

export default Post
