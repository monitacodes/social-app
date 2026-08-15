import { Router } from 'express'
import {
  listPosts,
  getFeed,
  getRandomPost,
  getPost,
  listRelatedPosts,
  createPost,
  updatePost,
  publishPost,
  unpublishPost,
  deletePost
} from '../controllers/post.controller.js'

const router = Router()

router.get('/', listPosts)
router.post('/', createPost)

// '/feed' and '/random' must be declared before '/:id'. Express tries routes in
// the order they are registered, so if '/:id' came first it would match the word
// "feed" and hand it to getPost as an id — which then fails as an invalid
// ObjectId.
router.get('/feed', getFeed)
router.get('/random', getRandomPost)

router.get('/:id/related', listRelatedPosts)
router.post('/:id/publish', publishPost)
router.post('/:id/unpublish', unpublishPost)

router.get('/:id', getPost)
router.patch('/:id', updatePost)
router.delete('/:id', deletePost)

export default router
