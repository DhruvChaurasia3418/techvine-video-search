# TechVine Video Search Frontend

This React app searches TechVine video titles and shows how the Spring Boot API responds as its token bucket empties and refills. Each valid search spends one token if available. The default backend starts with five tokens and adds one every 20 seconds.

## Run locally

1. Set up the Java 21 backend and start it on `127.0.0.1:8080`. [Backend walkthrough](../backend/README.md)
2. Install Node.js 22.12 or newer with npm, then run these commands in a separate terminal at the extracted project folder.

   ```sh
   cd frontend
   npm ci
   npm run dev
   ```

3. Open the React app in your browser. Vite forwards requests under `/api` to Spring Boot. [Local video-search demo](http://127.0.0.1:5173/)

## Try the demo

1. Search for **Arcade**. The page shows `200 OK`, matching video titles, and the updated token balance. Click a title to open its YouTube video.
2. Repeat the search quickly until the bucket is empty, then search once more before the next refill. The page shows `429 Too Many Requests` and leaves the previous results visible.
3. Watch the token meter refill, then search again. The status returns to `200 OK`.

The meter updates from the backend. The browser shows the server's balance and can make status reads while you wait for a refill.

## Follow a request through React

| Function in `src/main.jsx` | What it does |
| --- | --- |
| `App()` | Renders the search form, last HTTP status, results, and token meter. |
| `changeQuery()` | Keeps React state in sync with the text typed into the search field. |
| `search()` | Encodes the search term with `URLSearchParams`, calls the search endpoint, and updates the results when the request succeeds. |
| `refreshBucket()` | Reads the bucket status about once per second between searches. These reads spend zero tokens. |
| `Bucket()` | Displays the latest server-reported balance, capacity, and time until the next token. |
| `hideThumbnail()` | Hides a thumbnail if YouTube cannot load it. The video title still links to YouTube. |

| Request | How React uses it |
| --- | --- |
| `GET /api/videos/search?q=Arcade` | Displays the status and either replaces the results on success or shows a rate-limit message on `429`. |
| `GET /api/rate-limit` | Updates the token meter with `capacity`, `remaining`, `refillEverySeconds`, and `secondsUntilRefill`. |

## Project files

| File | What it does |
| --- | --- |
| [`src/main.jsx`](src/main.jsx) | Contains the React components and HTTP calls. |
| [`src/styles.css`](src/styles.css) | Styles the search form, results, and token meter. |
| [`index.html`](index.html) | Sets the page metadata and gives React a root element. |
| [`vite.config.js`](vite.config.js) | Serves the frontend on port 5173 and proxies the backend API on port 8080. |
| [`package.json`](package.json) and [`package-lock.json`](package-lock.json) | Define the npm commands and pin the installed dependencies. |

## Build and troubleshoot

- Run `npm run build` to compile the frontend into `dist/`.
- If the meter says it is waiting for the API, check whether the backend returns JSON at its status endpoint. [Local token bucket status](http://127.0.0.1:8080/api/rate-limit)
- If Spring Boot runs on another port, update the `/api` proxy target in `vite.config.js` and restart Vite.
- If port 5173 is occupied, stop the other frontend or start this one with `npm run dev -- --port 5175` and open the URL Vite prints.
