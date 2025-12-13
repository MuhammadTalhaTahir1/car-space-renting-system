This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Environment Setup

Create a `.env.local` in the project root with at least:

```
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>/<db>?retryWrites=true&w=majority
# Optional: override the default database name (falls back to car-space-renting-system)
MONGODB_DB=car-space-renting-system
```

Restart the dev server after adding or changing environment variables.

## Database Access Helpers

- `src/lib/db.ts` exposes `getMongoClient()` and `getDb()` so API routes reuse a single Mongo connection (hot-reload safe).
- Data access lives in `src/lib/repositories/*`. The helpers perform typed CRUD operations and set indexes (e.g. unique user email).
- Shared auth helpers are in `src/lib/auth/` for password hashing (`bcryptjs`) and setting/clearing the HTTP-only session cookie.

## Auth API Endpoints

| Method | Route                  | Description                                  |
| ------ | ---------------------- | -------------------------------------------- |
| POST   | `/api/auth/register`   | Creates consumer or provider users (auto-creates pending provider profile). |
| POST   | `/api/auth/login`      | Verifies credentials, issues session cookie. |
| POST   | `/api/auth/logout`     | Clears the session cookie.                   |
| GET    | `/api/auth/me`         | Returns the current authenticated user (401 otherwise). |
- **Provider Portal**: `/provider/login` and `/provider/register` now hook into the same auth APIs (provider accounts remain pending until admin approval).
- **Admin Portal**: `/admin/login` authenticates admins via the shared login endpoint and redirects to the admin dashboard.

## Local MongoDB Smoke Test

You can verify connectivity by temporarily adding an API route or using a REPL script:

```ts
import { getDb } from "@/lib/db";

async function healthCheck() {
  const db = await getDb();
  console.log("MongoDB connected:", db.databaseName);
  await db.admin().ping();
}

healthCheck();
```

Remove any temp code once you see the `"MongoDB connected"` message.

## Testing

Run the automated checks (compilation + Node test runner) via:

```bash
npm test
```

The script transpiles the relevant TypeScript files into `.tmp/tests` and executes every `*.test.ts` spec using Node’s built-in `node:test` runner.

## Custom Availability Format

When providers choose the `custom` availability type, each entry must look like:

```json
{
  "day": "Monday",
  "startTime": "08:00",
  "endTime": "18:00"
}
```

- `day` must be a full weekday name (Monday–Sunday, case-insensitive).
- `startTime`/`endTime` use 24-hour `HH:MM` format, and the start must be earlier than the end.
- Each day can be defined at most once.

The API rejects payloads that don’t meet these rules, and the provider form surfaces inline validation errors before submission.

## Guest Space Search Filters

`GET /api/spaces/public` now accepts optional query parameters so the consumer browse page can filter results:

| Param | Description |
| --- | --- |
| `city` | Case-insensitive match on the listing city |
| `state` | Case-insensitive state/region match |
| `minPrice` / `maxPrice` | Hourly-rate bounds (numbers) |
| `availabilityType` | One of `24_7`, `business_hours`, `custom` |
| `day`, `startTime`, `endTime` | When `availabilityType=custom`, narrows to schedules covering the specified weekday and time window (`HH:MM`) |

Example:

```
/api/spaces/public?city=Sydney&minPrice=5&maxPrice=20&availabilityType=custom&day=Friday&startTime=08:00&endTime=10:00
```

The `/spaces` UI exposes these filters via the “Apply filters” form and keeps them in the URL so searches are shareable.

## Admin Live Spaces Review

Admins can manage approved/archived listings from `/admin/spaces/live`:

- Filter by city, state, status, provider name/email, and free-text search. Filters + pagination persist in the URL (`?city=Sydney&status=approved&page=2`), so views are shareable/bookmarkable.
- Use the Actions column for quick toggles: activate/deactivate a space, archive/restore it, or jump to the full edit screen (`/admin/spaces/live/[spaceId]`).
- The detail page allows editing core metadata (title, address, rates, status, activation) with validation, then saving via the admin PATCH API.

### Manual QA checklist

1. Open `/admin/spaces/live`, apply various filter combinations, and confirm the URL updates accordingly (e.g. `?city=Melbourne&status=archived`).
2. Click a row to open `/admin/spaces/live/<spaceId>`, edit fields (title, address, hourly rate), and save; verify the list reflects changes on refresh.
3. From the list, test the quick actions:
   - Toggle activation (Active → Inactive and back).
   - Archive an approved space, then use “Restore” to bring it back to Approved.
4. Run `npm test` to execute automated specs (`tests/publicSpacesFilters.test.ts`, `tests/providerSpaceDeleteApi.test.ts`, etc.) before committing.
