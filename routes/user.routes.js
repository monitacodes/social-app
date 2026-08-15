import { Router } from 'express'
import {
  listUsers,
  listTopUsers,
  getUser,
  listUserPosts,
  getUserStats,
  createUser,
  updateUser,
  updateUserEmail,
  deleteUser
} from '../controllers/user.controller.js'

const router = Router()

// Paths are relative: index.js mounts this router at /users, so '/' below is
// GET /users. This file is pure wiring — every decision lives in the controller.
router.get('/', listUsers)
router.post('/', createUser)

// The more specific paths come before '/:id' so that a literal segment is never
// mistaken for an id. '/top' is the clearest case: registered after '/:id' it
// would be handed to getUser as an id and fail as an invalid ObjectId.
router.get('/top', listTopUsers)

router.get('/:id/posts', listUserPosts)
router.get('/:id/stats', getUserStats)
router.patch('/:id/email', updateUserEmail)

router.get('/:id', getUser)
router.patch('/:id', updateUser)
router.delete('/:id', deleteUser)

export default router
