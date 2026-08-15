# API reference

Every endpoint, in the order you would actually call them. The page is one
continuous session: Ada and Alan are created at the top, and everything after
that uses the ids they were given — so you can read it straight through, or
paste the commands one after another and watch the same thing happen.

- **Base URL** — `http://localhost:3000` (set `PORT` to change it)
- **No authentication.** A request says who is acting by passing that
  person's id, either in the body (`author`) or in the path.
- **Ids are MongoDB ObjectIds** — 24 hex characters. The ones here came from
  a real run; yours will differ, so copy them out of your own responses.
- **Everything is JSON**, including every error.

The cast:

| Who | Ends up with |
|---|---|
| **Ada Lovelace** | Two published posts and one draft |
| **Alan Turing** | One published post |

## Endpoints

| Endpoint | What it does |
|---|---|
| [`GET /`](#get) | Is the server up? |
| [`POST /users`](#post-users-register-someone) | Register a person |
| [`GET /users`](#get-users-list-and-search) | List, search, sort, page |
| [`GET /users/:id`](#get-users-id-one-person) | Fetch one person |
| [`PATCH /users/:id`](#patch-users-id-update) | Change a name or bio |
| [`PATCH /users/:id/email`](#patch-users-id-email) | Change an email address |
| [`POST /posts`](#post-posts-write-one) | Write a post (starts as a draft) |
| [`POST /posts/:id/publish`](#post-posts-id-publish) | Draft → published |
| [`GET /posts`](#get-posts-list) | Every post, author expanded |
| [`GET /posts`](#get-posts-filter-and-search) | Filter by author, status, text |
| [`GET /posts/feed`](#get-posts-feed) | Published posts, newest first |
| [`GET /posts/:id`](#get-posts-id-one-post) | Fetch one post |
| [`GET /posts/:id/related`](#get-posts-id-related) | More from the post's author |
| [`GET /posts/random`](#get-posts-random) | One published post, at random |
| [`PATCH /posts/:id`](#patch-posts-id-edit) | Edit the text |
| [`POST /posts/:id/unpublish`](#post-posts-id-unpublish) | Published → draft |
| [`GET /users/:id/posts`](#get-users-id-posts) | One person's posts, for a profile |
| [`GET /users/:id/stats`](#get-users-id-stats) | How much someone has written |
| [`GET /search`](#get-search) | People and posts in one call |
| [`GET /stats`](#get-stats) | Platform-wide summary |
| [`GET /users/top`](#get-users-top) | Authors ranked by output |
| [`DELETE /posts/:id`](#delete-posts-id-delete) | Remove one post |
| [`DELETE /users/:id`](#delete-users-id-delete) | Remove a person and their posts |

## Conventions

**Single records** come back under `data`, usually with a `message`:

```json
{ "message": "New user created", "data": { "_id": "…", "name": "…" } }
```

**Lists** add `pageInfo`, and take `?page=` and `?limit=` (default 20,
max 100). Out-of-range values are clamped rather than rejected, so a mistyped
URL still returns a sensible page:

```json
{
  "data": [],
  "pageInfo": { "page": 1, "limit": 20, "total": 3, "totalPages": 1, "hasNextPage": false, "hasPreviousPage": false }
}
```

Below, `pageInfo` and the expanded `author` are printed on one line to keep
the examples short. The API returns them the same as any other object.

**Errors** always carry a `message`, and validation failures add an `errors`
array naming every field at once. They are collected in [Errors](#errors).

## Liveness

<a name="get"></a>

### `GET /`

A quick check that the server is running. This one does not touch the database.

```bash
curl http://localhost:3000/
```

`200 OK`

```json
{
  "app": "Social Media App",
  "version": 1,
  "now": "2026-08-08T09:12:04.881Z"
}
```

## Users

<a name="post-users-register-someone"></a>

### `POST /users` — register someone

Create a person. `name` is 3–50 characters, `email` must be unique, and `bio` is optional (up to 200).

```bash
curl -X POST http://localhost:3000/users \
  -H 'Content-Type: application/json' \
  -d '{
    "name": "Ada Lovelace",
    "email": "ada@example.com",
    "bio": "Writes about machines."
  }'
```

`201 Created`

```json
{
  "message": "New user created",
  "data": {
    "name": "Ada Lovelace",
    "email": "ada@example.com",
    "bio": "Writes about machines.",
    "_id": "68b1f0aa11c3d4e5f6000a01",
    "createdAt": "2026-08-08T09:15:21.881Z",
    "updatedAt": "2026-08-08T09:15:21.881Z"
  }
}
```

Keep the `_id` — every request Ada makes from here on needs it.

Do the same for Alan — `Alan Turing`, `alan@example.com` — and keep his id too.

<a name="get-users-list-and-search"></a>

### `GET /users` — list and search

Everyone, newest first. `?q=` searches names **and** emails (case-insensitive), `?sort=` takes `newest`, `oldest`, or `name`, and `?page=` / `?limit=` page through.

```bash
curl 'http://localhost:3000/users?sort=name&limit=2'
```

`200 OK`

```json
{
  "data": [
    {
      "_id": "68b1f0aa11c3d4e5f6000a01",
      "name": "Ada Lovelace",
      "email": "ada@example.com",
      "bio": "Writes about machines.",
      "createdAt": "2026-08-08T09:15:21.881Z",
      "updatedAt": "2026-08-08T09:15:21.881Z"
    },
    "… and the rest"
  ],
  "pageInfo": { "page": 1, "limit": 2, "total": 2, "totalPages": 1, "hasNextPage": false, "hasPreviousPage": false }
}
```

<a name="get-users-id-one-person"></a>

### `GET /users/:id` — one person

One person, or a `404` if nobody has that id.

```bash
curl http://localhost:3000/users/68b1f0aa11c3d4e5f6000a01
```

`200 OK`

```json
{
  "data": {
    "_id": "68b1f0aa11c3d4e5f6000a01",
    "name": "Ada Lovelace",
    "email": "ada@example.com",
    "bio": "Writes about machines.",
    "createdAt": "2026-08-08T09:15:21.881Z",
    "updatedAt": "2026-08-08T09:15:21.881Z"
  }
}
```

<a name="patch-users-id-update"></a>

### `PATCH /users/:id` — update

Change a name or a bio — only those two. The schema rules are re-checked, so a two-character name is rejected here just as it would be on create.

```bash
curl -X PATCH http://localhost:3000/users/68b1f0aa11c3d4e5f6000a01 \
  -H 'Content-Type: application/json' \
  -d '{
    "bio": "Writes about machines, and the notes that describe them."
  }'
```

`200 OK`

```json
{
  "message": "User updated",
  "data": {
    "_id": "68b1f0aa11c3d4e5f6000a01",
    "name": "Ada Lovelace",
    "email": "ada@example.com",
    "bio": "Writes about machines, and the notes that describe them.",
    "createdAt": "2026-08-08T09:15:21.881Z",
    "updatedAt": "2026-08-08T09:18:38.881Z"
  }
}
```

<a name="patch-users-id-email"></a>

### `PATCH /users/:id/email`

Changing an email gets its own endpoint, so that "somebody already has this address" is an obvious `400` rather than a surprise buried in a general-purpose update.

```bash
curl -X PATCH http://localhost:3000/users/68b1f0aa11c3d4e5f6000a01/email \
  -H 'Content-Type: application/json' \
  -d '{
    "email": "ada.lovelace@example.com"
  }'
```

`200 OK`

```json
{
  "message": "Email updated",
  "data": {
    "_id": "68b1f0aa11c3d4e5f6000a01",
    "name": "Ada Lovelace",
    "email": "ada.lovelace@example.com",
    "bio": "Writes about machines, and the notes that describe them.",
    "createdAt": "2026-08-08T09:15:21.881Z",
    "updatedAt": "2026-08-08T09:21:55.881Z"
  }
}
```

## Posts

A post starts as a **draft** and becomes visible only once it is published:

```text
draft ──POST /posts/:id/publish──▶ published
      ◀─POST /posts/:id/unpublish─
```

<a name="post-posts-write-one"></a>

### `POST /posts` — write one

Write a post. `content` is 30–1000 characters and `author` is a user id — a `404` comes back if nobody has it. New posts are drafts, so nothing is public yet.

```bash
curl -X POST http://localhost:3000/posts \
  -H 'Content-Type: application/json' \
  -d '{
    "content": "Spent the morning tracing one request through every layer of this API.",
    "author": "68b1f0aa11c3d4e5f6000a01"
  }'
```

`201 Created`

```json
{
  "message": "Post created by Ada Lovelace",
  "data": {
    "content": "Spent the morning tracing one request through every layer of this API.",
    "author": "68b1f0aa11c3d4e5f6000a01",
    "status": "draft",
    "publishedAt": null,
    "_id": "68b1f0bb22c3d4e5f6000b01",
    "createdAt": "2026-08-08T09:25:12.881Z",
    "updatedAt": "2026-08-08T09:25:12.881Z"
  }
}
```

<a name="post-posts-id-publish"></a>

### `POST /posts/:id/publish`

Make a draft public. `publishedAt` is stamped now and the post joins the feed.

```bash
curl -X POST http://localhost:3000/posts/68b1f0bb22c3d4e5f6000b01/publish
```

`200 OK`

```json
{
  "message": "Post published",
  "data": {
    "_id": "68b1f0bb22c3d4e5f6000b01",
    "content": "Spent the morning tracing one request through every layer of this API.",
    "author": "68b1f0aa11c3d4e5f6000a01",
    "status": "published",
    "publishedAt": "2026-08-08T09:28:29.881Z",
    "createdAt": "2026-08-08T09:25:12.881Z",
    "updatedAt": "2026-08-08T09:28:29.881Z"
  }
}
```

Publishing something already published answers `409 Conflict` rather than quietly doing nothing — see [Errors](#errors).

Add three more the same way, so the rest of the page has something to read.
Passing `"status": "published"` on create skips the separate publish call:

```bash
# Ada, published — "Notes on pagination: clamp the numbers instead of rejecting them."
# Ada, left as a draft — "A half-finished thought that is not ready to share…"
# Alan, published — "Ada asked whether a machine could ever surprise us…"
```

Ada now has two published posts and one draft; Alan has one published.

<a name="get-posts-list"></a>

### `GET /posts` — list

Every post, with the author expanded to a name and an email instead of a bare id.

```bash
curl 'http://localhost:3000/posts?limit=2'
```

`200 OK`

```json
{
  "data": [
    {
      "_id": "68b1f0bb22c3d4e5f6000b04",
      "content": "Ada asked whether a machine could ever surprise us. I think it can.",
      "author": { "_id": "68b1f0aa11c3d4e5f6000a02", "name": "Alan Turing", "email": "alan@example.com" },
      "status": "published",
      "publishedAt": "2026-08-08T09:31:46.881Z",
      "createdAt": "2026-08-08T09:31:46.881Z",
      "updatedAt": "2026-08-08T09:31:46.881Z"
    },
    "… and the rest"
  ],
  "pageInfo": { "page": 1, "limit": 2, "total": 4, "totalPages": 2, "hasNextPage": true, "hasPreviousPage": false }
}
```

<a name="get-posts-filter-and-search"></a>

### `GET /posts` — filter and search

The filters stack. `?userId=`, `?status=`, `?q=`, `?page=`, `?limit=` and `?sort=newest|oldest|recentlyPublished` all combine, so a single endpoint answers "Ada's drafts" or "published posts mentioning pagination".

```bash
curl 'http://localhost:3000/posts?userId=68b1f0aa11c3d4e5f6000a01&status=draft'
```

`200 OK`

```json
{
  "data": [
    {
      "_id": "68b1f0bb22c3d4e5f6000b03",
      "content": "A half-finished thought that is not ready to share with anybody yet.",
      "author": { "_id": "68b1f0aa11c3d4e5f6000a01", "name": "Ada Lovelace", "email": "ada.lovelace@example.com" },
      "status": "draft",
      "publishedAt": null,
      "createdAt": "2026-08-08T09:35:03.881Z",
      "updatedAt": "2026-08-08T09:35:03.881Z"
    }
  ],
  "pageInfo": { "page": 1, "limit": 20, "total": 1, "totalPages": 1, "hasNextPage": false, "hasPreviousPage": false }
}
```

An unknown `?status=` is a `400` rather than an empty list, because it is almost always a typo.

<a name="get-posts-feed"></a>

### `GET /posts/feed`

What a visitor sees: published posts only, most recently published first. Drafts never appear here.

```bash
curl 'http://localhost:3000/posts/feed?limit=2'
```

`200 OK`

```json
{
  "data": [
    {
      "_id": "68b1f0bb22c3d4e5f6000b04",
      "content": "Ada asked whether a machine could ever surprise us. I think it can.",
      "author": { "_id": "68b1f0aa11c3d4e5f6000a02", "name": "Alan Turing", "email": "alan@example.com" },
      "status": "published",
      "publishedAt": "2026-08-08T09:31:46.881Z",
      "createdAt": "2026-08-08T09:31:46.881Z",
      "updatedAt": "2026-08-08T09:31:46.881Z"
    },
    "… and the rest"
  ],
  "pageInfo": { "page": 1, "limit": 2, "total": 3, "totalPages": 2, "hasNextPage": true, "hasPreviousPage": false }
}
```

<a name="get-posts-id-one-post"></a>

### `GET /posts/:id` — one post

One post.

```bash
curl http://localhost:3000/posts/68b1f0bb22c3d4e5f6000b01
```

`200 OK`

```json
{
  "data": {
    "_id": "68b1f0bb22c3d4e5f6000b01",
    "content": "Spent the morning tracing one request through every layer of this API.",
    "author": { "_id": "68b1f0aa11c3d4e5f6000a01", "name": "Ada Lovelace", "email": "ada.lovelace@example.com" },
    "status": "published",
    "publishedAt": "2026-08-08T09:28:29.881Z",
    "createdAt": "2026-08-08T09:25:12.881Z",
    "updatedAt": "2026-08-08T09:28:29.881Z"
  }
}
```

<a name="get-posts-id-related"></a>

### `GET /posts/:id/related`

More from the same author — their other **published** posts, never this one and never a draft. Paged like any other list.

```bash
curl http://localhost:3000/posts/68b1f0bb22c3d4e5f6000b01/related
```

`200 OK`

```json
{
  "data": [
    {
      "_id": "68b1f0bb22c3d4e5f6000b02",
      "content": "Notes on pagination: clamp the numbers instead of rejecting them.",
      "author": { "_id": "68b1f0aa11c3d4e5f6000a01", "name": "Ada Lovelace", "email": "ada.lovelace@example.com" },
      "status": "published",
      "publishedAt": "2026-08-08T09:38:20.881Z",
      "createdAt": "2026-08-08T09:38:20.881Z",
      "updatedAt": "2026-08-08T09:38:20.881Z"
    }
  ],
  "pageInfo": { "page": 1, "limit": 20, "total": 1, "totalPages": 1, "hasNextPage": false, "hasPreviousPage": false }
}
```

<a name="get-posts-random"></a>

### `GET /posts/random`

One published post, picked at random by the database. A different post each time, and a `404` when nothing is published yet.

```bash
curl http://localhost:3000/posts/random
```

`200 OK`

```json
{
  "data": {
    "_id": "68b1f0bb22c3d4e5f6000b02",
    "content": "Notes on pagination: clamp the numbers instead of rejecting them.",
    "author": { "_id": "68b1f0aa11c3d4e5f6000a01", "name": "Ada Lovelace", "email": "ada.lovelace@example.com" },
    "status": "published",
    "publishedAt": "2026-08-08T09:38:20.881Z",
    "createdAt": "2026-08-08T09:38:20.881Z",
    "updatedAt": "2026-08-08T09:38:20.881Z"
  }
}
```

<a name="patch-posts-id-edit"></a>

### `PATCH /posts/:id` — edit

Edit the text. Content only — a post cannot be moved to a different author.

```bash
curl -X PATCH http://localhost:3000/posts/68b1f0bb22c3d4e5f6000b01 \
  -H 'Content-Type: application/json' \
  -d '{
    "content": "Spent the morning tracing one request through every layer of this API, one file at a time."
  }'
```

`200 OK`

```json
{
  "message": "Post updated",
  "data": {
    "_id": "68b1f0bb22c3d4e5f6000b01",
    "content": "Spent the morning tracing one request through every layer of this API, one file at a time.",
    "author": { "_id": "68b1f0aa11c3d4e5f6000a01", "name": "Ada Lovelace", "email": "ada.lovelace@example.com" },
    "status": "published",
    "publishedAt": "2026-08-08T09:28:29.881Z",
    "createdAt": "2026-08-08T09:25:12.881Z",
    "updatedAt": "2026-08-08T09:41:37.881Z"
  }
}
```

<a name="post-posts-id-unpublish"></a>

### `POST /posts/:id/unpublish`

Pull a post back to draft. It leaves the feed and `publishedAt` is cleared.

```bash
curl -X POST http://localhost:3000/posts/68b1f0bb22c3d4e5f6000b01/unpublish
```

`200 OK`

```json
{
  "message": "Post unpublished",
  "data": {
    "_id": "68b1f0bb22c3d4e5f6000b01",
    "content": "Spent the morning tracing one request through every layer of this API, one file at a time.",
    "author": "68b1f0aa11c3d4e5f6000a01",
    "status": "draft",
    "publishedAt": null,
    "createdAt": "2026-08-08T09:25:12.881Z",
    "updatedAt": "2026-08-08T09:44:54.881Z"
  }
}
```

Publish it again with `POST /posts/:id/publish` — `publishedAt` is stamped with the new time.

## A person's own work

<a name="get-users-id-posts"></a>

### `GET /users/:id/posts`

The same data as `/posts?userId=`, but shaped for a profile page — the author is named once at the top instead of repeated on every post. Add `?status=draft` to narrow.

```bash
curl 'http://localhost:3000/users/68b1f0aa11c3d4e5f6000a01/posts?limit=2'
```

`200 OK`

```json
{
  "data": {
    "author": { "id": "68b1f0aa11c3d4e5f6000a01", "name": "Ada Lovelace" },
    "posts": [
      {
        "_id": "68b1f0bb22c3d4e5f6000b03",
        "content": "A half-finished thought that is not ready to share with anybody yet.",
        "author": "68b1f0aa11c3d4e5f6000a01",
        "status": "draft",
        "publishedAt": null,
        "createdAt": "2026-08-08T09:35:03.881Z",
        "updatedAt": "2026-08-08T09:35:03.881Z"
      },
      "… and the rest"
    ]
  },
  "pageInfo": { "page": 1, "limit": 2, "total": 3, "totalPages": 2, "hasNextPage": true, "hasPreviousPage": false }
}
```

<a name="get-users-id-stats"></a>

### `GET /users/:id/stats`

How active someone has been. These are counts the database works out itself, so no posts travel over the network.

```bash
curl http://localhost:3000/users/68b1f0aa11c3d4e5f6000a01/stats
```

`200 OK`

```json
{
  "data": {
    "userId": "68b1f0aa11c3d4e5f6000a01",
    "name": "Ada Lovelace",
    "memberSince": "2026-08-08T09:15:21.881Z",
    "publishedPosts": 2,
    "draftPosts": 1,
    "totalPosts": 3
  }
}
```

## Search and stats

These read across both collections, so they belong to neither.

<a name="get-search"></a>

### `GET /search`

People **and** posts at once. This is a preview rather than a paged list: a few of each kind of match, plus the full totals — enough for a client to show "1 person, 1 post" and link to `/users?q=` or `/posts?q=` for the rest.

```bash
curl 'http://localhost:3000/search?q=ada'
```

`200 OK`

```json
{
  "data": {
    "query": "ada",
    "users": [
      {
        "_id": "68b1f0aa11c3d4e5f6000a01",
        "name": "Ada Lovelace",
        "email": "ada.lovelace@example.com",
        "bio": "Writes about machines, and the notes that describe them.",
        "createdAt": "2026-08-08T09:15:21.881Z",
        "updatedAt": "2026-08-08T09:21:55.881Z"
      }
    ],
    "posts": [
      {
        "_id": "68b1f0bb22c3d4e5f6000b04",
        "content": "Ada asked whether a machine could ever surprise us. I think it can.",
        "author": { "_id": "68b1f0aa11c3d4e5f6000a02", "name": "Alan Turing", "email": "alan@example.com" },
        "status": "published",
        "publishedAt": "2026-08-08T09:31:46.881Z",
        "createdAt": "2026-08-08T09:31:46.881Z",
        "updatedAt": "2026-08-08T09:31:46.881Z"
      }
    ]
  },
  "counts": {
    "users": 1,
    "posts": 1,
    "returned": { "users": 1, "posts": 1 },
    "limit": 5
  }
}
```

`?limit=` caps each list (default 5, max 25). There is no `?page=` — page
through `/users?q=` or `/posts?q=` instead. Only **published** posts are
searchable: a draft is private to its author, and this endpoint has no way of
knowing who is asking. Calling it without `?q=` is a `400`.

<a name="get-stats"></a>

### `GET /stats`

A summary of the whole platform, for a dashboard or a status page.

```bash
curl http://localhost:3000/stats
```

`200 OK`

```json
{
  "data": {
    "users": 2,
    "posts": {
      "total": 4,
      "published": 3,
      "drafts": 1
    },
    "postsThisWeek": 4,
    "lastPublishedAt": "2026-08-08T09:48:11.881Z",
    "generatedAt": "2026-08-08T09:51:28.881Z"
  }
}
```

<a name="get-users-top"></a>

### `GET /users/top`

The most prolific authors, ranked by how much they have published. Anyone with nothing published is left out entirely. Paged like any other list.

```bash
curl http://localhost:3000/users/top
```

`200 OK`

```json
{
  "data": [
    {
      "publishedPosts": 2,
      "lastPublishedAt": "2026-08-08T09:48:11.881Z",
      "userId": "68b1f0aa11c3d4e5f6000a01",
      "name": "Ada Lovelace",
      "email": "ada.lovelace@example.com"
    },
    {
      "publishedPosts": 1,
      "lastPublishedAt": "2026-08-08T09:31:46.881Z",
      "userId": "68b1f0aa11c3d4e5f6000a02",
      "name": "Alan Turing",
      "email": "alan@example.com"
    }
  ],
  "pageInfo": { "page": 1, "limit": 20, "total": 2, "totalPages": 1, "hasNextPage": false, "hasPreviousPage": false }
}
```

## Deleting

<a name="delete-posts-id-delete"></a>

### `DELETE /posts/:id` — delete

Remove one post.

```bash
curl -X DELETE http://localhost:3000/posts/68b1f0bb22c3d4e5f6000b03
```

`200 OK`

```json
{
  "message": "Post deleted",
  "data": {
    "deletedPostId": "68b1f0bb22c3d4e5f6000b03"
  }
}
```

<a name="delete-users-id-delete"></a>

### `DELETE /users/:id` — delete

Remove a person **and everything they wrote**. Deleting the user alone would leave posts pointing at an author id that no longer resolves, so the posts go too and the response says how many.

```bash
curl -X DELETE http://localhost:3000/users/68b1f0aa11c3d4e5f6000a02
```

`200 OK`

```json
{
  "message": "User deleted",
  "data": {
    "deletedPosts": 1
  }
}
```

## Errors

Every failure is JSON, never an HTML page.

| Status | When |
|---|---|
| `400` | Failed validation, a duplicate unique field, a malformed id, an unknown `?status=`, a search with no term |
| `404` | A referenced record does not exist, or no route matched the URL |
| `409` | The record exists, but not in the state the request assumed |
| `500` | An unexpected fault. The real error is logged server-side only, never returned |

Validation failures list **every** offending field at once, rather than stopping at the first.

```bash
curl -X POST http://localhost:3000/users \
  -H 'Content-Type: application/json' \
  -d '{
    "name": "Ad",
    "email": "not-an-email"
  }'
```

`400 Bad Request`

```json
{"message":"Invalid input","errors":["A name must be at least 3 characters long","That does not look like a valid email address"]}
```

A duplicate email is caught by a unique index in the database.

```bash
curl -X POST http://localhost:3000/users \
  -H 'Content-Type: application/json' \
  -d '{
    "name": "Ada Impostor",
    "email": "ada.lovelace@example.com"
  }'
```

`400 Bad Request`

```json
{"message":"Invalid input","errors":["A record with that email already exists"]}
```

An id that is not a valid ObjectId is the caller's mistake, so it is a `400` — not a `500`.

```bash
curl http://localhost:3000/users/not-an-id
```

`400 Bad Request`

```json
{"message":"'not-an-id' is not a valid id"}
```

A well-formed id that matches nobody is a `404`.

```bash
curl http://localhost:3000/users/000000000000000000000000
```

`404 Not Found`

```json
{"message":"User not found"}
```

Publishing a post that is already published is refused rather than ignored.

```bash
curl -X POST http://localhost:3000/posts/68b1f0bb22c3d4e5f6000b01/publish
```

`409 Conflict`

```json
{"message":"That post is already published"}
```

Searching for nothing is a mistake worth naming.

```bash
curl http://localhost:3000/search
```

`400 Bad Request`

```json
{"message":"A search term is required — try /search?q=ada"}
```

A URL that matches no route still answers in JSON.

```bash
curl http://localhost:3000/nope
```

`404 Not Found`

```json
{"message":"No route matches GET /nope"}
```
