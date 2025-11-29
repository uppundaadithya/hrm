# HRMS College Project - Backend + Dashboard

This project contains a simple Node.js + Express API to serve faculty data to the `dashboard.html` frontend and a seed script to import CSV data into MongoDB.

## Setup

1. Install dependencies (requires Node.js >= 18):

```bash
npm install
```

2. MongoDB:

- Ensure MongoDB is running locally (default: mongodb://localhost:27017/hrms) or provide a connection string via `MONGODB_URI`.
- Example for local MongoDB: `mongodb://127.0.0.1:27017/hrms`

3. Seed the DB (optional) — if your CSV files exist in the project root and match the keys:

```bash
# set env in windows cmd
set MONGODB_URI=mongodb://127.0.0.1:27017/hrms
npm run seed
```

4. Start the API server:

```bash
npm run dev # if you have nodemon
npm start   # plain node
```

5. Open `dashboard.html` in the browser:

- If the server is running locally on port 5000, `dashboard.html` will attempt to fetch from `/api/faculty` on the same origin. If you open the HTML file directly via `file:///`, fetch requests must be to the correct host (http://localhost:5000/api/faculty). You may either host the static file via a simple web server or open it with the `file:///` scheme and update the fetch URL accordingly (e.g., `http://localhost:5000/api/faculty`).

## File overview
- `server.js` - basic Express server exposing /api/faculty and /api/health
 - `server.js` - basic Express server exposing `/api/faculty`, `/api/collections` and `/api/health`.
 - `server.js` - basic Express server exposing `/api/faculty`, `/api/faculty/id/:uid` (single faculty detail), `/api/collections`, and `/api/health`.
- `models/Faculty.js` - Mongoose model
- `seed.js` - CSV seeder (reads `Copy of faculty_data(1) (1).csv` and `Copy of faculty_data(1).csv` by default)
- `dashboard.html` - updated dashboard that fetches from the API

## Notes
 - The CSV seeder tries to map columns including `name`, `role`, `department`, and `email`. You may need to adjust mapping if your CSV uses different field names.
- You can modify the MongoDB connection by setting `MONGODB_URI` in a `.env` file or environment variables.
 - `/api/collections` returns an array of objects describing available collections and a suggested role for each collection (where we heuristically determine if the collection likely holds teaching or non-teaching data). The frontend uses this to map UI roles to collection names.
 - `/api/faculty` accepts `?role=teaching|non-teaching` OR `?collection=<collectionName>` — the latter fetches documents directly from the named collection.
 - `/api/faculty/id/:uid` returns a single normalized faculty record by `uid` (where `uid` may be the MongoDB ObjectId or a `Faculty ID` string). You may optionally provide `?collection=<collectionName>` to look up the specific collection directly.
- If you prefer to serve the static dashboard from the Node server, I can add express.static middleware and a `public` folder.

If you want me to add a static host and CORS-safe runtime for `dashboard.html`, I can add an endpoint and serve the static page from the server.
