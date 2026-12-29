# OctoFit Tracker architecture

OctoFit Tracker is a three-tier application for a school fitness program. The starter code includes API contracts and intentionally incomplete implementation points so you can use GitHub Copilot agent mode in a test-driven loop.

![Three-tier OctoFit architecture](../.github/images/octofit-architecture.svg)

## Tier boundaries

- **Presentation tier**: React 19, Vite, React Router, Bootstrap, and a shared API client in `octofit-tracker/frontend/src`.
- **Logic tier**: Express and TypeScript routes/services in `octofit-tracker/backend/src` expose `/api/*` behavior on port `8000`.
- **Data tier**: Mongoose models and seed data in `octofit-tracker/backend/src/models` and `src/scripts/seed.ts` persist to MongoDB on port `27017`.

## Ports and environment rules

- MongoDB: `27017`
- Express API: `8000`
- Vite frontend: `5173`
- The browser calls relative `/api` paths. Vite proxies them to `http://localhost:8000`, so the unauthenticated API port stays private in Codespaces. `VITE_API_BASE_URL` can override the base URL.

## API contract

| Capability | Method and path | Expected behavior |
| --- | --- | --- |
| Activity tracking | `GET /api/activities`, `POST /api/activities` | List and create valid activity records. POST accepts `userId`, `teamId`, `type`, and `minutes`; `userId` and `teamId` must be well-formed IDs for an existing user and team; otherwise respond with a deliberate 4xx (never a 500 from a cast error). A created activity stores the submitted `user`, `team`, `type`, and `minutes` plus computed `points` and `occurredAt`. |
| Teams | `GET /api/teams`, `POST /api/teams` | List and create teams with members. Created and listed teams keep the submitted `name` and `mascot`. Reject a team without a name with `400`. |
| Leaderboard | `GET /api/leaderboard` | Return teams ordered by the sum of their activity points, highest first. Each entry has `teamName`, `totalPoints`, and a 1-based `rank`. |
| Workout suggestions | `GET /api/workouts/suggestions/:userEmail` | Recommend workouts from recent activity patterns for the matching seeded user's email address. The first suggestion's `focus` matches that user's goal or recent activity, with a `reason` explaining why. An email with no matching user returns a deliberate 4xx (for example, `404`). |

## Implementation decisions

- Presentation tier decision: Keep API requests in the shared frontend client and keep each route component responsible for displaying its own loading, success, empty, and accessible error states. Use relative `/api` paths so the Vite proxy handles local and Codespaces requests.
- Logic tier decision: Keep HTTP input validation, status codes, and capability behavior in the Express API and service layer. Return deliberate 4xx responses for invalid or missing records, and pass unexpected errors to the existing error handler.
- Data tier decision: Use Mongoose schemas to enforce required fields and relationships. Keep demo fixtures in the seed script, using stable upserts so repeated runs are idempotent and unrelated records are retained.
- Activity tracking approach: Validate the submitted user and team IDs, confirm both records exist, then persist the activity with its user, team, type, minutes, computed points, and occurrence time. Reject malformed or unknown references with a 4xx response.
- Team management approach: Require a non-empty team name, preserve the submitted name and mascot, and persist the member references through the Team model.
- Leaderboard approach: Aggregate activity points by team, sort totals descending, and assign sequential 1-based ranks in the response.
- Workout suggestions approach: Find the user by email, use their fitness goal and recent activity to select matching workouts, and include a reason for the recommendation. Return a deliberate 4xx response when the user does not exist.

## Test plan

Run the focused contract tests after the corresponding tier changes, then run both builds. The starter tests are expected to fail until their capability is implemented; a failure should be traced to its first failing assertion rather than worked around by changing a contract.

- Data tier: `npm run test:data --prefix octofit-tracker/backend` — failures indicate schema validation/defaults, model relationships, or seed idempotency/data coverage do not meet the data contract.
- Logic tier: `npm run test:api --prefix octofit-tracker/backend` — failures indicate incorrect route/service behavior, request validation, response shape/status, aggregation, or recommendation logic.
- Presentation tier: `npm test --prefix octofit-tracker/frontend` — failures indicate a route does not fetch/render API data or does not expose the required loading, empty, or accessible error state.
- Backend build: `npm run build --prefix octofit-tracker/backend` — failures indicate TypeScript errors in backend code or types.
- Frontend build: `npm run build --prefix octofit-tracker/frontend` — failures indicate frontend TypeScript or Vite production-build errors.

No test commands have been run for this plan yet; record their actual results when establishing the baseline and after implementation.
