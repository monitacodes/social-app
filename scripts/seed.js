import 'dotenv/config'

import { connectToDatabase, disconnectFromDatabase } from '../config/database.js'
import User from '../models/user.model.js'
import Post from '../models/post.model.js'

// Fills an empty database with a few records so the API has something to return
// the first time you call it. Safe to re-run: it clears both collections first,
// so seeding twice does not pile up duplicates.
export async function seedDatabase() {
  await Promise.all([User.deleteMany({}), Post.deleteMany({})])

  const [ada, alan] = await User.create([
    { name: 'Ada Lovelace', email: 'ada@example.com', bio: 'Writes about machines.' },
    { name: 'Alan Turing', email: 'alan@example.com', bio: 'Asks whether machines can think.' }
  ])

  const publishedPost = await Post.create({
    content: 'Spent the morning tracing a request through every layer of this API.',
    author: ada._id,
    status: 'published',
    publishedAt: new Date()
  })

  const draftPost = await Post.create({
    content: 'A half-finished thought about pagination that is not ready to share yet.',
    author: alan._id,
    status: 'draft'
  })

  return {
    users: 2,
    posts: 2,
    publishedPostId: publishedPost._id.toString(),
    draftPostId: draftPost._id.toString(),
    adaId: ada._id.toString()
  }
}

// Run the seed on its own with `npm run seed`.
if (import.meta.url === `file://${process.argv[1]}`) {
  await connectToDatabase(process.env.MONGODB_URL)
  const summary = await seedDatabase()
  console.log('Seeded:', summary)
  await disconnectFromDatabase()
}
