# EventHub: Event Ticket Booking System

A full-stack event ticket booking app built for the Incubyte TDD kata. Users can register, log in, search upcoming events, book tickets and cancel bookings. Admins can add, update and delete events and add seats.

## Tech stack
- **Backend:** Node.js, TypeScript, Express, SQLite (Node's built-in `node:sqlite`, stored in a file), JWT auth, bcrypt
- **Tests:** Vitest + Supertest (72 tests)
- **Frontend:** React (Vite), TypeScript, Tailwind CSS

## Features
- Register / login with JWT. The email set in `ADMIN_EMAIL` becomes the admin.
- Events (admin only for add / update / delete). List of upcoming events, and search by name, venue, category, date range and price range.
- Booking with a ticket count. Seats decrease, and total price = ticket price at booking time x tickets.
- Cancellation only by the booking owner, only before the event starts, never twice. Seats are returned.
- Admin can add seats to an event.
- "Book" is disabled for sold out or already started events. "Cancel" is shown only where cancelling is still allowed.

## Business rules (all covered by tests)
- Event code must be unique (create and update).
- Tickets must be a whole number >= 1 and <= seats available. Invalid requests are rejected and seats do not change.
- Past events cannot be booked.
- Booking and cancellation run inside database transactions.

## API
| Method | Endpoint | Access |
|---|---|---|
| POST | `/api/auth/register`, `/api/auth/login` | public |
| POST | `/api/events` | admin |
| GET | `/api/events` | logged in |
| GET | `/api/events/search` | logged in |
| PUT / DELETE | `/api/events/:id` | admin |
| POST | `/api/events/:id/book` | logged in |
| POST | `/api/events/:id/add-seats` | admin |
| GET | `/api/bookings/me` | logged in |
| POST | `/api/bookings/:id/cancel` | owner only |

## Run locally (Windows PowerShell)
Needs Node.js 22 or newer.

**Backend**
```powershell
cd backend
npm install
$env:ADMIN_EMAIL="admin@eventhub.com"
$env:JWT_SECRET="any-long-random-text"
npm run dev
```
API runs on http://localhost:3000. Whoever registers with `admin@eventhub.com` becomes the admin.

**Frontend** (in a second terminal)
```powershell
cd frontend
npm install
npm run dev
```
Open http://localhost:5173. Vite proxies `/api` to the backend.

**Tests**
```powershell
cd backend
npm test
npm run coverage
```

## Screenshots
| Login | Events |
|---|---|
| ![Login](docs/screenshots/login.png) | ![Events](docs/screenshots/events.png) |

| Admin | My Bookings |
|---|---|
| ![Admin](docs/screenshots/admin.png) | ![Bookings](docs/screenshots/bookings.png) |

## Test report
All 72 tests pass (auth 9, events 33, bookings 30). The full output with coverage is in [test-report.txt](test-report.txt).

The git history follows Red-Green: each feature has a `test: ... (red)` commit followed by a `feat: ... (green)` commit.

## My AI Usage
**Tools used:** Claude (Anthropic, claude.ai chat). No other AI tool. I used two Claude accounts because of message limits, so the chat history is in two parts.

**How I used it:** I am a beginner at full-stack coding, so I worked with Claude step by step. Claude chose the stack, wrote the failing tests first, then the implementation that made them pass, and generated the React components and Tailwind styling. I created the files in VS Code, ran every command myself, ran the tests, reported errors back, and pushed each commit. Every commit made with Claude's help has a `Co-authored-by` trailer.

**What I did myself:** Set up the repo and tools, typed and saved all files, ran and verified tests at each Red and Green step, fixed setup problems with Claude's help (a broken `db.ts`, an unsaved middleware file, a leftover Vite template), tested the app in the browser and took the screenshots.

**Reflection:** AI let me build a tested full-stack app much faster than I could alone, and the TDD flow gave me a clear way to check that generated code really works. The risk is trusting code I do not fully understand, so I ran the tests at each step and read the business rules to be able to explain them. In future I would write more of the tests myself.

The complete chat history is in the [prompts/](prompts/) folder.