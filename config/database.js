import mongoose from 'mongoose'

// Opens the database connection before the server starts accepting requests.
//
// Failing here is deliberate: an API that cannot reach its database can only
// answer errors, so it is better to stop at startup with a clear message than
// to listen on a port and fail one request at a time.
export async function connectToDatabase(connectionUrl) {
  if (!connectionUrl) {
    throw new Error('MONGODB_URL is not set. Copy .env.example to .env and fill it in.')
  }

  await mongoose.connect(connectionUrl)

  console.log('Database connection established ✅')
}

// Closes the connection cleanly. Used by the seed script and the in-memory dev
// server so the Node process can exit instead of hanging on an open socket.
export async function disconnectFromDatabase() {
  await mongoose.disconnect()
}
