# Stage 11: AI log

## Tools
- Claude Code (Anthropic)

## Conversations
- Adapted the Stage 11 guide (authentication with JWT) to LeuCuLeu, plus the extra requirements from the lab: login with username or email, httpOnly cookie instead of localStorage, roles (admin, user, guest), mandatory 2FA with Google Authenticator for the admin, a guest mode with demo data, and five related tables.

## Key requests
### 1. Schema and accounts
- **Asked**: Two more tables, unique username and email, and an admin account `misu` / `misu@gmail.com` / `sunt misu`.
- **Got**: `users` gained `username` (UNIQUE), `rol`, `activ`, `totp_secret` and `totp_activ`. New tables `metode_plata` (linked from `plati.metoda_id`, `ON DELETE SET NULL`) and `jurnal_autentificari` (linked to `users`, `ON DELETE SET NULL`). Three accounts with bcrypt hashes generated with `bcryptjs`, and different payments for `ana` and `bogdan` so the data separation can be shown.
- **Changed or rejected**: I chose a `rol` ENUM column instead of a separate `roluri` table.

### 2. Backend: auth routes and middleware
- **Asked**: `/auth/register`, `/auth/login`, `/auth/me`, a middleware for every route, and `user_id` only from the token.
- **Got**: `requireAuth` reads the JWT from the httpOnly cookie (or from `Authorization: Bearer`, for curl and the automatic check), verifies it with `HS256` and then reads the role and the `activ` flag from the database, so a blocked user loses access immediately. `requireRol("admin")` protects `/admin` and the category changes. Login accepts the email or the username, gives the same message for an unknown account and a wrong password, and also runs bcrypt for unknown accounts so the response time does not reveal which emails exist. Failed attempts are limited in memory (10 per 15 minutes). `DEMO_USER_ID` is gone from `routes/plati.js`.
- **Changed or rejected**: `username` is optional in `POST /auth/register` (it is made from the email when it is missing), so the automatic check, which sends only `nume`, `email` and `parola`, still works. The form asks for it.

### 3. 2FA with Google Authenticator
- **Asked**: 2FA, mandatory only for the admin.
- **Got**: TOTP (RFC 6238) written with Node's `crypto` in `backend/src/totp.js`, and the QR code made with the `qrcode` package. After a correct password the admin gets only a short "2FA step" token (5 minutes), which cannot open any protected route; the full session comes after a correct 6-digit code. Normal users can turn 2FA on and off from `/cont`; the admin cannot turn it off.

### 4. Guest mode
- **Asked**: A guest who can play with basic data and see statistics, without changing the database.
- **Got**: `POST /auth/vizitator` gives a token with the `vizitator` role; `GET /plati` returns the demo data from `backend/src/demoData.js`, and any write gets `403`. In the frontend, `sandbox.js` keeps a copy in memory, so the guest can add, check and delete payments and see the monthly statistics.

### 5. Frontend
- **Got**: `AuthContext` (checks `/auth/me` on start, so a refresh keeps the session), `ProtectedRoute` with optional roles, login page with the 2FA step and a guest button, register page with username, `/cont` and `/admin` (statistics, users, categories, login log), and the payment method on the form, card and detail page.

## What I learned / what did not work
- A cookie with `httpOnly` cannot be read by JavaScript, so the frontend cannot know if it is logged in: it has to ask `/auth/me`. `fetch` also needs `credentials: "include"` and CORS needs `credentials: true`.
- `SameSite=Strict` stops other sites from sending the cookie, which protects against CSRF.
- bcrypt reads only the first 72 bytes of a password, so longer passwords are rejected.
- Google Authenticator uses HMAC-SHA1 for its codes. That is fine there, because the codes expire after 30 seconds; passwords still use bcrypt, not SHA or MD5.
