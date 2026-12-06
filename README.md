# Ritsan Enterprises — Official Website

Marketing site for Ritsan Enterprises with contact and product lead forms backed by SendGrid.

## Stack

- **Backend:** Node.js + Express (`server.js`)
- **Frontend:** Static HTML/CSS/JS in `public/`
- **Email:** SendGrid (`@sendgrid/mail`)
- **Tests:** Node built-in test runner (`node --test`)

## Quick start

```bash
npm ci
cp .env.example .env   # fill in SENDGRID_API_KEY (and adjust TO/FROM if needed)
npm start
```

Open http://localhost:5000

| Script | Purpose |
| --- | --- |
| `npm start` | Run the server |
| `npm run dev` | Run with auto-reload (`node --watch`) |
| `npm test` | Unit/integration tests (SendGrid mocked) |
| `npm run lint` | Syntax check + ESLint |

## Environment variables

See [`.env.example`](.env.example).

| Variable | Required | Description |
| --- | --- | --- |
| `SENDGRID_API_KEY` | Yes | SendGrid API key (`SG....`). Server refuses to start without it. |
| `PORT` | No | Defaults to `5000` |
| `TO_EMAIL` | No | Lead inbox (default: `ritsan.enterprises1711@gmail.com`) |
| `FROM_EMAIL` | No | Verified SendGrid sender |
| `RATE_LIMIT_MAX` | No | Email API requests per IP per 15 minutes (default `20`) |

## API

### `POST /send-email`

Contact form.

```json
{ "name": "…", "email": "…", "message": "…" }
```

### `POST /prebook`

Business lead forms (pre-book, trial, demo, contact).

```json
{
  "business": "…",
  "owner": "…",
  "email": "…",
  "phone": "…",
  "requirements": "optional",
  "topic": "optional subject label"
}
```

Both endpoints: JSON only, rate-limited, fields validated and HTML-escaped before email delivery.

## Deploy notes

- Requires Node 18+.
- Set env vars on the host (do not commit `.env`).
- `FROM_EMAIL` must be a verified sender in SendGrid.
- After the production domain is live: update `public/robots.txt` (and add a `sitemap.xml`), and consider enabling a strict CSP in `server.js` (currently relaxed so AdSense/Fonts work).

## License

ISC — see [LICENSE](LICENSE).
