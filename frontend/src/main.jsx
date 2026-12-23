// Renders the video search page and shows the token balance reported by Spring Boot.
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';

// Shows the available tokens and the time until the next refill.
function Bucket({ status }) {
  return (
    <aside className="bucket" aria-labelledby="bucket-title">
      <div className="bucket-heading">
        <h2 id="bucket-title">Token bucket</h2>
        <span className="policy">Shared by all searches</span>
      </div>
      {status ? (
        <>
          <div className="token-count">
            <strong>{status.remaining}</strong>
            <span> / {status.capacity} tokens available</span>
          </div>
          {status.capacity <= 10 ? (
            <div className="tokens" aria-hidden="true">
              {Array.from({ length: status.capacity }, (_, index) => (
                <span key={index} className={index < status.remaining ? 'filled' : ''} />
              ))}
            </div>
          ) : (
            <progress aria-label="Available tokens" value={status.remaining} max={status.capacity} />
          )}
          <dl className="bucket-details">
            <div><dt>Cost per search</dt><dd>1 token</dd></div>
            <div><dt>Refill rate</dt><dd>1 token every {status.refillEverySeconds}s</dd></div>
            <div>
              <dt>Next refill</dt>
              <dd>{status.remaining === status.capacity ? 'Bucket full' : `In ${status.secondsUntilRefill}s`}</dd>
            </div>
          </dl>
        </>
      ) : <p className="muted">Waiting for the Spring Boot API.</p>}
    </aside>
  );
}

// Keeps the search form, last request status, and results together on one page.
function App() {
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [status, setStatus] = useState(null);
  const [lastRequest, setLastRequest] = useState(null);
  const [result, setResult] = useState(null);

  // Read the bucket once a second. These status requests never spend a token.
  useEffect(() => {
    // Pause polling during a search so an old response cannot overwrite the latest balance.
    if (searching) return;
    const controller = new AbortController();
    let timer;

    // Fetch the current balance and schedule the next read after this one finishes.
    async function refreshBucket() {
      try {
        const response = await fetch('/api/rate-limit', { signal: controller.signal });
        if (response.ok) {
          const snapshot = await response.json();
          if (!controller.signal.aborted) setStatus(snapshot);
        }
      } catch {
        // The next refresh can recover if the local backend is restarting.
      } finally {
        if (!controller.signal.aborted) timer = setTimeout(refreshBucket, 1000);
      }
    }
    refreshBucket();

    // Stop the timer and cancel any pending read when a search starts or the page closes.
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [searching]);

  // Save what the student types into the search field.
  function changeQuery(event) {
    setQuery(event.target.value);
  }

  // Submit one API request and keep the last successful results visible if the bucket is empty.
  async function search(event) {
    event.preventDefault();
    const term = query.trim();
    if (!term || searching) return;

    setSearching(true);
    try {
      const params = new URLSearchParams({ q: term });
      const response = await fetch(`/api/videos/search?${params}`);
      if (response.ok) setResult({ term, videos: await response.json() });
      setLastRequest(response.status);
    } catch {
      setLastRequest('offline');
    } finally {
      setSearching(false);
    }
  }

  // Keep the video link usable when YouTube cannot load its thumbnail.
  function hideThumbnail(event) {
    event.currentTarget.hidden = true;
  }

  return (
    <>
      <header className="topbar">
        <div className="shell topbar-inner">
          <a href="https://www.youtube.com/@TechVineChannel" className="brand" target="_blank" rel="noreferrer">
            <span aria-hidden="true" className="brand-mark">tv</span>
            TechVine
          </a>
          <span className="series">System Design</span>
        </div>
      </header>
      <main className="shell">
        <div className="intro">
          <h1>Rate limiting</h1>
          <p>Search the TechVine video library and see what happens when the API runs out of tokens.</p>
        </div>
        <div className="workspace">
          <section className="search-panel" aria-labelledby="search-title">
            <h2 id="search-title">Video search</h2>
            <form onSubmit={search}>
              <label className="sr-only" htmlFor="video-query">Search video titles</label>
              <input id="video-query" type="search" placeholder="Try Google Cloud or Arcade"
                maxLength={120} required value={query} onChange={changeQuery} />
              <button disabled={searching || !query.trim()}>{searching ? 'Searching…' : 'Search'}</button>
            </form>
            <div aria-live="polite" role="status">
              {lastRequest === 200 && <p className="request allowed"><strong>200 OK</strong> Search reached the database.</p>}
              {lastRequest === 429 && <p className="request limited"><strong>429 Too Many Requests</strong> Wait for a token, then search again.</p>}
              {lastRequest === 'offline' && <p className="request limited">Could not complete the search. Check that Spring Boot is running.</p>}
              {typeof lastRequest === 'number' && lastRequest !== 200 && lastRequest !== 429 &&
                <p className="request limited"><strong>HTTP {lastRequest}</strong> Search could not be completed.</p>}
            </div>
            {result ? (
              <div className="results">
                <h3>{result.videos.length} {result.videos.length === 1 ? 'result' : 'results'} for “{result.term}”</h3>
                {result.videos.length > 0 && <ul className="videos">
                  {result.videos.map(video => (
                    <li key={video.id}>
                      <a href={video.youtubeUrl} target="_blank" rel="noreferrer">
                        <span className="thumbnail">
                          <img
                            src={`https://i.ytimg.com/vi/${new URL(video.youtubeUrl).searchParams.get('v')}/mqdefault.jpg`}
                            alt="" loading="lazy" onError={hideThumbnail} />
                        </span>
                        <span className="video-title">{video.title}</span>
                      </a>
                    </li>
                  ))}
                </ul>}
              </div>
            ) : <p className="muted search-hint">Repeat a search quickly to watch the token count drop.</p>}
          </section>
          <Bucket status={status} />
        </div>
      </main>
    </>
  );
}

// Mount the React page in the root element from index.html.
createRoot(document.getElementById('root')).render(<App />);
