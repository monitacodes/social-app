// Builds an Error that carries an HTTP status code.
//
// Controllers throw these instead of writing a response themselves, which keeps
// every handler on a single happy path: check a condition, throw if it fails,
// and let middleware/error-handler.js turn the throw into JSON. Express 5
// forwards errors thrown inside async handlers automatically, so no controller
// in this project needs a try/catch.
export function apiError(status, message) {
  const error = new Error(message)
  error.status = status
  return error
}
