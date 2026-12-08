# Stage 10: AI log

## Tools
- Claude Code (Anthropic)

## Conversations
- Adapted the Stage 10 guide (persistence and full CRUD with MariaDB) to LeuCuLeu: moving the payments from the server memory into MariaDB in Docker, adding categories, and editing on the detail page.

## Key requests
### 1. Docker and the schema
- **Asked**: The `docker-compose.yml`, `.env.example` and `database/schema.sql` from the guide, for the `plati` resource.
- **Got**: A `mariadb:11.4` service (`leuculeu-db`) with a volume and a healthcheck, and three tables: `users`, `categorii` and `plati`. `tip` and `frecventa` are `ENUM` columns with the same values as `validation.js` and `constants.js`, `finalizat` and `anulat` are `BOOLEAN`, `suma` is `DECIMAL(10,2)` and `data` is `DATE`. The sample data is the Stage 9 in-memory array, with categories (Divertisment, Sanatate, Productivitate, Cumparaturi, Transport, Utilitati) and one payment without a category.
- **Changed or rejected**: Port 3306 was already taken by another MariaDB container on my machine, so my local `.env` files use `DB_PORT=3307`; the `.env.example` files keep 3306.

### 2. Backend on the database
- **Asked**: `db.js`, the `SELECT 1` check in `server.js`, and the routes rewritten with parameterized queries.
- **Got**: A pool with `decimalNumbers: true`, so `suma` comes back as a number. `SELECT_PLATA` uses `LEFT JOIN categorii` and `DATE_FORMAT` so `data` stays `YYYY-MM-DD` instead of a JS date shifted by the timezone. `mapPlata` turns `0/1` into `true/false`. PATCH builds `SET` only from the keys accepted by `valideazaPlata` and passes the row from the database as `existenta`, so the rules between fields still work. `GET /categorii` is a separate router, and `ER_NO_REFERENCED_ROW_2` becomes a `400`.
- **Changed or rejected**: The list is ordered by date, newest first, rather than finished items last as in the guide, because it is a payment history.

### 3. Reusable form and the detail page
- **Asked**: The form used for both adding and editing, the category on the card, and edit/delete on the detail page.
- **Got**: `PlataForm` takes `categorii`, `initial`, `onSubmit`, `submitLabel`, `resetDupaSalvare` and `arataStatus`; the panel with the hide button moved into `PlatiPage`. The edit mode shows a "Platit" checkbox (`form-finalizat`) and a category select (`form-categorie_id`). The detail page has `detail-edit` and keeps the cancel/reactivate button, because canceling also deletes the later payments of the series.
- **Changed or rejected**: Canceling is not a checkbox in the edit form, so it always goes through the series logic. Generated subscription payments keep the category of the payment they come from.

## What I learned / what did not work
- With `?` placeholders a title like `x'); DROP TABLE plati; --` is saved as plain text, and `GET /plati/1 OR 1=1` is rejected as an invalid id.
- MariaDB returns `BOOLEAN` as a number, `DECIMAL` as a string and `DATE` as a JS date unless the backend converts them.
- `schema.sql` runs only on an empty volume: after changing it, `docker compose down -v` is needed.
- Did not work at first: the container would not start with "port is already allocated", because another MariaDB was already using 3306.
