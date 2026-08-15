
// Load dotenv before anything else that might read process.env.
import 'dotenv/config'

import express from 'express'
import { fileURLToPath } from 'url'

import { connectToDatabase } from './config/database.js'
import { errorHandler, notFoundHandler } from './middleware/error-handler.js'
import userRoutes from './routes/user.routes.js'
import postRoutes from './routes/post.routes.js'
import searchRoutes from './routes/search.routes.js'
import statsRoutes from './routes/stats.routes.js'

const { PORT = 3000, MONGODB_URL } = process.env

export function createApp() {
  const app = express()

  // Parse JSON and URL-encoded request bodies.
  app.use(express.json())
  app.use(express.urlencoded({ extended: true }))

  // Health check / home route.
  app.get('/', (request, response) => {
    response.json({
      app: 'Social Media App',
      version: 1,
      now: new Date().toISOString()
    })
  })

  // Application routes.
  app.use('/users', userRoutes)
  app.use('/posts', postRoutes)
  app.use('/search', searchRoutes)
  app.use('/stats', statsRoutes)

  // Error handling must come last.
  app.use(notFoundHandler)
  app.use(errorHandler)

  return app
}

// Only start the server when this file is run directly.
const isMainModule = process.argv[1]
  ? fileURLToPath(import.meta.url) === process.argv[1]
  : false

if (isMainModule) {
  try {
    await connectToDatabase(MONGODB_URL)

    const app = createApp()

    app.listen(PORT, () => {
      console.log(`Social Media App is running on http://localhost:${PORT}`)
    })
  } catch (error) {
    console.error('Failed to start the application:', error)
    process.exit(1)
  }
}
