// The single place where an error becomes an HTTP response.
//
// Version 1 of this project repeated the same try/catch in all twelve handlers.
// Express 5 hands any error thrown inside an async handler to middleware like
// this one, so the controllers below are free of error handling entirely.

// Runs when no route matched the URL at all. Without it Express would answer
// with its own HTML page, which is jarring for an API that otherwise speaks JSON.
export function notFoundHandler(req, res) {
  res.status(404).json({
    message: `No route matches ${req.method} ${req.originalUrl}`
  })
}

// Must be registered last, and must take four arguments — that is how Express
// tells an error handler apart from ordinary middleware, even though `next` is
// not used here.
// eslint-disable-next-line no-unused-vars
export function errorHandler(error, req, res, next) {
  // A rule declared in a schema was broken. Mongoose collects one message per
  // offending field, so the client is told about all of them at once.
  if (error.name === 'ValidationError') {
    return res.status(400).json({
      message: 'Invalid input',
      errors: Object.values(error.errors).map((fieldError) => fieldError.message)
    })
  }

  // A unique index rejected the write. This arrives from MongoDB rather than
  // from Mongoose, which is why it is not a ValidationError. `keyPattern` names
  // every field in the index, so a two-field index reports both.
  if (error.code === 11000) {
    const fields = Object.keys(error.keyPattern ?? {})

    return res.status(400).json({
      message: 'Invalid input',
      errors: [`A record with that ${fields.join(' and ')} already exists`]
    })
  }

  // A value could not be converted to the type the schema expects — almost
  // always an id that is not a valid ObjectId, as in GET /users/abc. Version 1
  // let this fall through to a 500; it is the caller's mistake, so it is a 400.
  if (error.name === 'CastError') {
    return res.status(400).json({
      message: `'${error.value}' is not a valid ${error.path === '_id' ? 'id' : error.path}`
    })
  }

  // An error a controller raised on purpose via apiError(), such as a 404 for a
  // missing record or a 409 for a post that is already published.
  if (error.status) {
    return res.status(error.status).json({ message: error.message })
  }

  // Anything else is a genuine fault. Log the real error for the developer and
  // tell the client nothing that could leak internals.
  console.error(error)

  res.status(500).json({ message: 'Something went wrong' })
}
