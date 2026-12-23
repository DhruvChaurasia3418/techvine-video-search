# TechVine Video Search and Rate Limiting

Search the TechVine video library and watch each valid search spend a token when one is available. The Spring Boot controller checks the bucket before it queries H2. H2 holds 921 public uploads from the [TechVine uploads playlist](https://www.youtube.com/playlist?list=UU6h6gIdnRJkQVUDnGlGKS2A) as of November 20, 2026.

## Download the project

Download the ZIP and extract it. Open the extracted folder in your editor. It contains both `backend/` and `frontend/`. [Download the complete project ZIP](https://github.com/DhruvChaurasia3418/techvine-video-search/archive/refs/heads/main.zip)

```text
techvine-video-search-main/
├── backend/     Spring Boot API, H2 seed data, and token bucket tests
├── frontend/    React search page and live token meter
└── output/pdf/  Backend flow diagram
```

## Run locally

Install Java 21, Maven, and Node.js 22.12 or later with npm. Maven and npm download dependencies on first setup. The app runs locally with an embedded H2 database. Video thumbnails and playback use YouTube. [Java 21](https://adoptium.net/temurin/releases?version=21) · [Maven](https://maven.apache.org/install.html) · [Node.js](https://nodejs.org/en/download)

### 1. Start the Spring Boot API

In a terminal at the extracted folder, run these commands.

```sh
cd backend
mvn spring-boot:run
```

In IntelliJ, you can open `backend/pom.xml` as a Maven project, select Java 21, and run `TechVineApplication.main()`. Either way, Spring Boot listens on port 8080. The bucket status endpoint should show five tokens at startup. [Check the local API](http://127.0.0.1:8080/api/rate-limit)

### 2. Start the React app

Open a second terminal at the extracted folder and run these commands.

```sh
cd frontend
npm ci
npm run dev
```

Keep both apps running. Vite serves the page on port 5173 and forwards `/api` calls to Spring Boot on port 8080. [Open the local demo](http://127.0.0.1:5173/)

## Walk through the demo

1. Search for **Arcade**. The UI shows `200 OK`, one fewer token, and the matching videos. Click a result to open it on YouTube.
2. Submit the same search several times in quick succession. When the available count shows zero, click **Search** again. The controller returns `429 Too Many Requests` with a `Retry-After` header. The earlier successful results stay visible.
3. Watch the bucket gain one token. Search again and observe `200 OK`.
4. In the browser's Network tab, look at `GET /api/videos/search?q=Arcade` and its response headers. The page also reads `GET /api/rate-limit` to refresh the meter. Those reads spend zero tokens.

## Trace the code

The app-specific guides explain the Java methods, REST endpoints, React components, and development proxy. The PDF shows the request branches and refill timeline. [Backend walkthrough](backend/README.md) · [Frontend walkthrough](frontend/README.md) · [Flow diagram PDF](output/pdf/techvine-backend-flow.pdf)

```mermaid
flowchart LR
    A[React search] --> B[Search controller]
    B -->|Valid term| C[Token bucket]
    B -->|Invalid term| D[HTTP 400]
    C -->|Token spent| E[Repository]
    E --> F[(H2 videos table)]
    C -->|Bucket empty| G[HTTP 429 and Retry-After]
```

| File | What to show |
| --- | --- |
| `schema.sql` and `data.sql` | Spring Boot runs the scripts to create and seed the H2 `videos` table at startup. |
| `Video.java` | A JPA entity maps each row to its UUID, title, and YouTube URL. |
| `VideoRepository.java` | Spring Data JPA derives the case-insensitive title search from the method name. |
| `VideoController.java` | The search endpoint validates the term, tries to spend one token, and calls the repository when allowed. |
| `TokenBucket.java` | A synchronized method calculates elapsed refill intervals and spends a token in the same operation. The bucket starts full, caps refills at capacity, and uses a monotonic clock. |
| `main.jsx` | React submits the search, displays the response and remaining tokens, and reads bucket state to update the countdown. |

`package.json` lists the frontend dependencies and commands. `package-lock.json` pins the exact packages installed by `npm ci`.

## Try the original policy

The demo defaults to a capacity of 5 and one new token every 20 seconds. Use the settings below in `backend/src/main/resources/application.properties` and restart Spring Boot to model the original example.

```properties
demo.rate-limit.capacity=100
demo.rate-limit.refill-interval=2m
```

Capacity controls the initial burst. The refill interval controls the sustained rate. If 5,000 requests arrive within one minute while the bucket is initially full and no refill is due in that window, 100 pass and 4,900 receive `429`. A refill adds one token. Over time, the example allows one request every two minutes after the burst.

This lesson uses one bucket shared by all searches in one process. Restarting Spring Boot refills the bucket. In a multi-instance setup, each independent in-memory limiter has its own balance. An [API gateway](https://docs.spring.io/spring-cloud-gateway/reference/spring-cloud-gateway-server-webmvc/filters/ratelimiter.html) is a common place to enforce limits before forwarding requests. A shared quota across replicas requires coordinated bucket state. To give clients separate budgets, choose a stable identity such as an authenticated user ID or API key and maintain a bucket per identity.

## Check the build

Run the bucket checks with `mvn test` from `backend/`. Build the React assets with `npm run build` from `frontend/`.

## Troubleshoot the local setup

- If the browser refuses the connection on port 5173, start Vite and open the URL shown in its terminal.
- If the page loads but the token meter keeps waiting, open the API status endpoint to confirm Spring Boot is listening. [Local API status](http://127.0.0.1:8080/api/rate-limit)
- If port 8080 is occupied, change `server.port` in `backend/src/main/resources/application.properties` and match the new port in `frontend/vite.config.js`. Restart both apps after editing.
- If port 5173 is occupied, start Vite with `npm run dev -- --port 5175` and use the URL it prints.
