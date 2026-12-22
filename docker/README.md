# Run Sageant with Docker

One command starts the database, the API and the website on your computer.

## What you need
- Docker Desktop, running.
- A `.env` file in the project root (`sageant/.env`). Create it from the example (next step). Never commit it.

## Create the .env file (first time only)
From the project root (`sageant`):

```
# Windows PowerShell
Copy-Item docker\.env.example .env

# Mac / Linux
cp docker/.env.example .env
```

Open `.env` and set `Jwt__Key` (32 or more characters). The Jwt values work as they are for local use, but use your own key. That is all: there is nothing else to set up. Images (logos, user photos, product images) are saved in the database itself, so no Azure or other storage account is needed.

## Start
Open a terminal in the `docker` folder and run:

```
docker compose up -d --build
```

The first time it downloads images and builds, so it takes a few minutes. After that, `docker compose up -d` starts in seconds (add `--build` only when the code changed).

## Open it

| What | Address |
|---|---|
| The app (frontend) | http://localhost:3000 |
| API directly (Swagger) | http://localhost:8081/sageant |
| Database (pgAdmin / DBeaver) | `localhost`, port `5433`, database `sageant`, user `sageant`, password `sageant_local` |

On the very first start the database is empty: create an organisation on the sign-up page, then sign in.

## Everyday commands

| Do this | Command |
|---|---|
| See what is running | `docker compose ps` |
| Watch the API log | `docker compose logs -f api` |
| Stop (keeps your data) | `docker compose stop` |
| Stop and remove containers (keeps your data) | `docker compose down` |
| Rebuild after code changes | `docker compose up -d --build` |
| Wipe the database and start fresh | `docker compose down -v` |

## How it fits together
- `db`: Postgres 16. The schema file `Postgres DB/db sql file - schema info.sql` runs once, when the data volume is empty. Data lives in the Docker volume `pgdata`, so it survives restarts.
- `api`: the .NET API. It talks to the `db` container (the database setting in `docker-compose.yml` replaces any in `.env`). Images are saved in the `image_files` table of the same database.
- `frontend`: the built React app served by nginx. nginx sends every `/api/...` call to the `api` container, so the browser never needs CORS.

## If something goes wrong
- **Port already in use:** change the left number of the port in `docker-compose.yml` (for example `"3000:80"` to `"3001:80"`).
- **API stops at start:** run `docker compose logs api`. A message about `Jwt:Key` means the root `.env` is missing or has no `Jwt__Key` of 32+ characters.
- **Database changes in the schema file do not appear:** that file only runs on an empty volume. Run `docker compose down -v`, then start again (this deletes the local data).
- **"no such host" while building:** Docker could not reach the internet for a moment. Run the command again.
