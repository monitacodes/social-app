# Social Media App

A small REST API for a social network: people register, write posts, and publish
them. Built with **Express 5**, **Mongoose 9**, and **MongoDB Atlas**.

There is no authentication. A request says who is acting by passing that user's
id, which keeps the focus on data modelling and HTTP rather than on sessions.

## Requirements

- [Node.js](https://nodejs.org) 18 or newer
- A free [MongoDB Atlas](https://www.mongodb.com/cloud/atlas) cluster

## Getting a connection string

1. Create a free cluster at [cloud.mongodb.com](https://cloud.mongodb.com).
2. **Database Access** → add a database user and note its password.
3. **Network Access** → add your IP address (or `0.0.0.0/0` while developing).
4. **Connect** → **Drivers** → copy the connection string. It looks like:

   ```text
   mongodb+srv://<username>:<password>@cluster0.abcde.mongodb.net/?retryWrites=true&w=majority
   ```

5. Replace `<username>` and `<password>` with the database user you made, and
   put a database name in the path, before the `?`:

   ```text
   mongodb+srv://ada:secret@cluster0.abcde.mongodb.net/socialmediaapp?retryWrites=true&w=majority
   ```

   Atlas creates the `socialmediaapp` database automatically on the first write.

## Running it

```bash
git clone https://github.com/monitacodes/social-media-app.git
cd social-media-app
npm install
cp .env.example .env      # then paste your Atlas URL into MONGODB_URL
npm run dev
```

Expected output:

```text
Database connection established ✅
Social Media App is running on http://localhost:3000
```

Check it is alive:

```bash
curl http://localhost:3000
```

| Command | What it does |
|---|---|
| `npm run dev` | Start with nodemon — restarts whenever a file changes |
| `npm start` | Start once, without the file watcher |
| `npm run seed` | Wipe the database and insert two users and two posts |

The server connects to MongoDB **before** it starts listening, so if the URL is
wrong or your IP is not allowed the process stops with an error rather than
accepting requests it cannot serve.

### If it will not connect

| Message | Usual cause |
|---|---|
| `MONGODB_URL is not set` | No `.env` file, or the variable is empty |
| `Could not connect to any servers…` | Your IP is not in the Atlas **Network Access** list |
| `bad auth : Authentication failed` | Wrong database user or password in the URL |

A password containing `@`, `:`, `/`, or `#` has to be percent-encoded in the
URL — `p@ss` becomes `p%40ss`.

## Environment variables

| Variable | Purpose | Example |
|---|---|---|
| `PORT` | Port to listen on (defaults to `3000`) | `3000` |
| `MONGODB_URL` | Atlas connection string; the path segment is the database name | `mongodb+srv://…/socialmediaapp` |

`.env` is gitignored. Never commit it — the connection string contains a password.

## Trying the endpoints

**[API.md](API.md) is the full reference** — every endpoint with a real request
and the response it returns, written as one continuous session so you can paste
the commands one after another.

The short version: create a user, write a post, publish it, and read the feed.

```bash
# 1. Create a user — copy the _id from the response
curl -X POST http://localhost:3000/users \
  -H 'Content-Type: application/json' \
  -d '{"name":"Ada Lovelace","email":"ada@example.com","bio":"Writes about machines."}'

# 2. Write a post, using that id as the author
curl -X POST http://localhost:3000/posts \
  -H 'Content-Type: application/json' \
  -d '{"content":"Tracing a request through every layer of this API.","author":"PASTE_USER_ID"}'

# 3. Publish it — new posts start as drafts
curl -X POST http://localhost:3000/posts/PASTE_POST_ID/publish

# 4. Read the public feed
curl http://localhost:3000/posts/feed

# 5. Search across people and posts, and check the platform summary
curl 'http://localhost:3000/search?q=ada'
curl http://localhost:3000/stats
```

### With Postman

Import `postman/social-media-app.postman_collection.json`, open the Collection
Runner, and run it top to bottom — 50 requests across 6 folders. The only
setting that matters is the `baseUrl` collection variable, which defaults to
`http://localhost:3000`.

The requests chain: creating a user saves its id into a collection variable,
creating a post saves its id, and later requests reuse them, so the order within
each folder matters. New users are registered with a `{{$guid}}` in the email and
the last folder deletes everything it made, so the collection can be run
repeatedly against the same database.

**Folder 5 is deliberately made of failing requests** — each one expects a
`400`, `404`, or `409` — so a green run there means the validation and the guards
are working, not that nothing went wrong.

## Endpoints

All 22 at a glance. For a worked example of each — the exact request and the
response it returns — see **[API.md](API.md)**.

### Users

| Method | Path | Notes |
|---|---|---|
| `GET` | `/users` | `?q=` search name/email · `?page=` `?limit=` · `?sort=newest\|oldest\|name` |
| `GET` | `/users/top` | Most prolific authors, ranked by published post count, paged |
| `GET` | `/users/:id` | `404` if there is no such user |
| `GET` | `/users/:id/posts` | That user's posts, paged · `?status=draft` to narrow |
| `GET` | `/users/:id/stats` | Published, draft, and total post counts |
| `POST` | `/users` | `201` with the created record |
| `PATCH` | `/users/:id` | Name and bio only; schema rules re-checked |
| `PATCH` | `/users/:id/email` | Email changes get their own endpoint and error |
| `DELETE` | `/users/:id` | Also deletes that user's posts; reports how many |

### Posts

| Method | Path | Notes |
|---|---|---|
| `GET` | `/posts` | `?userId=` `?status=` `?q=` `?page=` `?limit=` `?sort=` — all combine |
| `GET` | `/posts/feed` | Published only, most recently published first |
| `GET` | `/posts/random` | One published post, picked at random. `404` if nothing is published |
| `GET` | `/posts/:id` | Author expanded to name and email |
| `GET` | `/posts/:id/related` | More from the same author — published, excluding this post, paged |
| `POST` | `/posts` | `404` if the author does not exist; starts as a draft |
| `PATCH` | `/posts/:id` | Content only; the author cannot be reassigned |
| `POST` | `/posts/:id/publish` | `409` if already published |
| `POST` | `/posts/:id/unpublish` | `409` if already a draft |
| `DELETE` | `/posts/:id` | |

### Search and stats

These two read across both collections, so they belong to neither and live in
their own controllers.

| Method | Path | Notes |
|---|---|---|
| `GET` | `/search?q=` | People and posts in one call. `?limit=` caps each list (default 5, max 25). `400` without a term |
| `GET` | `/stats` | Platform summary: user count, published/draft/total posts, posts this week, last publish time |

`GET /` returns the app name, version, and current time — a quick liveness check.

`/search` is a **preview**, not a paged list: it returns a handful of each kind
of match plus the full totals, so a client can show "3 people, 41 posts" and
link to `/users?q=` or `/posts?q=` for the rest. That is why it takes `?limit=`
but no `?page=`. Only published posts are searchable — a draft is private to its
author, and this endpoint has no way of knowing who is asking.

## The data

**User** — `name` (3–50 characters), `email` (unique, lowercased,
format-checked), `bio` (optional, ≤200), plus `createdAt` and `updatedAt`.

**Post** — `content` (30–1000 characters), `author` → User,
`status` (`draft` | `published`), `publishedAt`, plus timestamps.

One user writes many posts. Deleting a user deletes their posts too, so no post
is left pointing at an author who no longer exists.

### The post lifecycle

New posts start as `draft`. A draft does not appear in the feed — publishing is
what makes a post public.

```text
draft ──POST /posts/:id/publish──▶ published
      ◀─POST /posts/:id/unpublish─
```

Publishing something already published returns `409 Conflict` rather than
silently doing nothing, because the caller believed something untrue about the
post.

## Response shapes

List endpoints return the records under `data` and paging details under
`pageInfo`:

```json
{
  "data": [{ "_id": "…", "name": "Ada Lovelace", "email": "ada@example.com" }],
  "pageInfo": {
    "page": 1,
    "limit": 20,
    "total": 1,
    "totalPages": 1,
    "hasNextPage": false,
    "hasPreviousPage": false
  }
}
```

Errors are always JSON, never an HTML page:

| Status | When |
|---|---|
| `400` | Failed validation, a duplicate unique field, a malformed id, an unknown `?status=` |
| `404` | A referenced record does not exist, or no route matched the URL |
| `409` | The record exists, but not in the state the request assumed |
| `500` | An unexpected fault; the real error is logged server-side only |

Validation failures list every offending field at once:

```json
{ "message": "Invalid input", "errors": ["A name must be at least 3 characters long"] }
```

## How it is organised

```text
index.js              Creates the app, mounts routers, connects, listens
config/database.js    Opening and closing the database connection
models/               Mongoose schemas — the shape and rules of the data
controllers/          All the logic: read input, check, query, respond
                      user · post · search · stats
routes/               Verb + path → controller. No logic.
middleware/           The one error handler every route funnels into
utils/                Shared helpers: paging, search, 404s, typed errors
scripts/seed.js       Sample data
postman/              A collection covering every endpoint
API.md                Every endpoint, with a worked request and response
```

Requests flow in one direction: `index.js` → a router → a controller → a model →
MongoDB, and the controller writes the response.

Three details worth knowing if you extend it:

- **Route order matters.** `/posts/feed`, `/posts/random`, and `/users/top` are
  registered before `/:id`. Express matches routes in registration order, so the
  reverse would let `/:id` capture the word `feed` and fail as an invalid id.
  The same applies to `/users/:id/stats` and its siblings.
- **There is no try/catch in the controllers.** Express 5 forwards errors thrown
  inside an async handler to error middleware, so every failure lands in
  `middleware/error-handler.js` and each handler reads as a single happy path.
- **Three endpoints use aggregation pipelines** rather than a `find()`, because
  the answer is not a list of documents: `/users/top` ranks authors by counting
  rows in the *posts* collection and joining back to users, `/posts/random` uses
  `$sample` so the database picks the row, and `/stats` is counts all the way
  down. Each pipeline is commented stage by stage.

## License

ISC
