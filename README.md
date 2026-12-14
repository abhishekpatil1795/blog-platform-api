#  Blog Platform API

A complete REST API built with Node.js and Express. It includes JWT authentication, validated CRUD for posts, comments, likes, pagination, full-text-style search, tag filtering, security headers, rate limiting, and interactive Swagger documentation.

## Run locally

If you already have a `.env` file, keep it and skip the copy step.

### Bash

```bash
npm install
cp -n .env.example .env
npm start
```

### PowerShell

```powershell
npm install
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
npm start
```

Open [http://localhost:3000/docs](http://localhost:3000/docs). The API stores data in `data/db.json` by default; the file is created on first run. For production, attach a persistent disk or replace `src/store.js` with a managed database adapter.

## Endpoint summary

| Method | Endpoint | Auth | Purpose |
|---|---|---:|---|
| POST | `/api/v1/auth/register` | No | Create account and receive JWT |
| POST | `/api/v1/auth/login` | No | Authenticate and receive JWT |
| GET | `/api/v1/auth/me` | Yes | Get current user |
| GET | `/api/v1/posts` | No | List published posts; `page`, `limit`, `search`, `tag` |
| GET | `/api/v1/posts/:id` | No | Read a post and its comments |
| POST/PATCH/DELETE | `/api/v1/posts[/:id]` | Yes | Create, edit, delete own posts |
| GET/POST | `/api/v1/posts/:id/comments` | Mixed | List or add comments |
| DELETE | `/api/v1/comments/:id` | Yes | Delete own comment |
| GET/POST | `/api/v1/posts/:id/like` | Yes | Read or toggle like |
| GET | `/health` | No | Health check |

Use `Authorization: Bearer <token>` for protected routes. The default global limit is 100 requests per 15 minutes per IP; auth endpoints are limited to 10 requests per 15 minutes.

## Deploy free on Render

1. Push this folder to a GitHub repository.
2. In Render, choose **New + → Blueprint** and select the repository.
3. Render will read `render.yaml`, generate `JWT_SECRET`, install dependencies, and start the service.
4. Verify `https://<your-service>.onrender.com/health` and open `/docs`.

Render's free filesystem is ephemeral, so this demo's JSON data can reset on redeploy or sleep. For durable production data, use a free Postgres provider and implement the same store interface in `src/store.js`.
