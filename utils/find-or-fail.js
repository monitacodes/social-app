import { apiError } from './api-error.js'

// Loads one document by id, or throws a 404 with a message naming what was
// missing ("User not found", "Post not found").
//
// Nearly every handler needs this exact three-line dance, so it lives here once.
// The `label` is passed in rather than derived from the model so the message
// reads the way a person would say it.
export async function findOrFail(Model, id, label) {
  const document = await Model.findById(id)

  if (!document) {
    throw apiError(404, `${label} not found`)
  }

  return document
}
