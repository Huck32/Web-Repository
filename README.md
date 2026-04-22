‎app.js‎
+238
Lines changed: 238 additions & 0 deletions
Original file line number	Diff line number	Diff line change
@@ -0,0 +1,238 @@
const SEARCH_QUERY = 'taco shop San Diego CA';
const PLACES_API_BASE = 'https://maps.googleapis.com/maps/api/place';
let apiKey = '';
function startSearch() {
  apiKey = document.getElementById('apiKeyInput').value.trim();
  if (!apiKey) {
    shakeInput();
    return;
  }
  showSection('results');
  showState('loading');
  searchTopRatedTacoShop();
}
async function searchTopRatedTacoShop() {
  try {
    // Text Search returns up to 20 results — we pick the one with the highest rating
    const url = `${PLACES_API_BASE}/textsearch/json?query=${encodeURIComponent(SEARCH_QUERY)}&type=restaurant&key=${apiKey}`;
    // The Places API requires server-side calls due to CORS; we load via a <script> trick
    // using the browser's own Maps JavaScript API instead.
    loadPlacesSDKAndSearch();
  } catch (err) {
    showError('Search failed', err.message);
  }
}
function loadPlacesSDKAndSearch() {
  // Remove any previously loaded Maps SDK to avoid duplicates
  const existing = document.getElementById('gmaps-script');
  if (existing) existing.remove();
  window.__onMapsReady = initPlacesSearch;
  const script = document.createElement('script');
  script.id = 'gmaps-script';
  script.src = `https://maps.googleapis.com/maps/api/js?key=${apiKey}&libraries=places&callback=__onMapsReady`;
  script.async = true;
  script.defer = true;
  script.onerror = () => showError('Invalid API key or network error', 'Make sure your API key is correct and the Places API is enabled in Google Cloud Console.');
  document.head.appendChild(script);
}
function initPlacesSearch() {
  const service = new google.maps.places.PlacesService(document.createElement('div'));
  const request = {
    query: SEARCH_QUERY,
    type: 'restaurant',
    fields: ['name', 'rating', 'user_ratings_total', 'formatted_address',
             'place_id', 'photos', 'opening_hours', 'price_level', 'geometry'],
  };
  service.textSearch(request, (results, status) => {
    if (status !== google.maps.places.PlacesServiceStatus.OK || !results || results.length === 0) {
      showError('No results found', `Google Places returned status: ${status}`);
      return;
    }
    // Sort by rating descending, then by review count as tiebreaker
    const sorted = results
      .filter(p => p.rating != null)
      .sort((a, b) => {
        if (b.rating !== a.rating) return b.rating - a.rating;
        return (b.user_ratings_total || 0) - (a.user_ratings_total || 0);
      });
    if (sorted.length === 0) {
      showError('No rated places found', 'Try again — Google may have returned unrated results.');
      return;
    }
    const winner = sorted[0];
    // Fetch full details to get the Maps URL and photo
    service.getDetails(
      { placeId: winner.place_id, fields: ['url', 'photos', 'formatted_phone_number'] },
      (details, detailStatus) => {
        const mapsUrl = (detailStatus === google.maps.places.PlacesServiceStatus.OK && details.url)
          ? details.url
          : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(winner.name + ' San Diego')}&query_place_id=${winner.place_id}`;
        let photoUrl = null;
        const photos = (details && details.photos) || winner.photos;
        if (photos && photos.length > 0) {
          photoUrl = photos[0].getUrl({ maxWidth: 800, maxHeight: 500 });
        }
        displayWinner(winner, mapsUrl, photoUrl);
      }
    );
  });
}
function displayWinner(place, mapsUrl, photoUrl) {
  document.getElementById('winnerName').textContent = place.name;
  // Rating stars
  const rating = place.rating || 0;
  document.getElementById('winnerRating').textContent = rating.toFixed(1);
  document.getElementById('winnerStars').innerHTML = buildStars(rating);
  const count = place.user_ratings_total;
  document.getElementById('winnerReviews').textContent = count
    ? `(${count.toLocaleString()} reviews)`
    : '';
  // Address
  const addrEl = document.getElementById('winnerAddress');
  if (place.formatted_address) {
    addrEl.textContent = place.formatted_address;
    document.getElementById('winnerAddressWrap').removeAttribute('hidden');
  } else {
    document.getElementById('winnerAddressWrap').setAttribute('hidden', '');
  }
  // Open/Closed status
  const statusEl = document.getElementById('winnerStatus');
  if (place.opening_hours) {
    const open = place.opening_hours.isOpen();
    statusEl.textContent = open ? 'Open now' : 'Closed now';
    statusEl.style.color = open ? '#16a34a' : '#dc2626';
    statusEl.style.fontWeight = '600';
    document.getElementById('winnerStatusWrap').removeAttribute('hidden');
  } else {
    document.getElementById('winnerStatusWrap').setAttribute('hidden', '');
  }
  // Price level
  const priceEl = document.getElementById('winnerPrice');
  if (place.price_level != null) {
    priceEl.textContent = '$'.repeat(place.price_level) || 'Free';
    document.getElementById('winnerPriceWrap').removeAttribute('hidden');
  } else {
    document.getElementById('winnerPriceWrap').setAttribute('hidden', '');
  }
  // Maps link
  document.getElementById('winnerMapsLink').href = mapsUrl;
  // Photo
  const photoEl = document.getElementById('winnerPhoto');
  const placeholder = document.getElementById('photoPlaceholder');
  if (photoUrl) {
    photoEl.src = photoUrl;
    photoEl.alt = `Photo of ${place.name}`;
    photoEl.onload = () => {
      photoEl.classList.add('loaded');
      placeholder.style.display = 'none';
    };
  }
  showState('winner');
}
function buildStars(rating) {
  const full  = Math.floor(rating);
  const half  = rating - full >= 0.5 ? 1 : 0;
  const empty = 5 - full - half;
  return (
    '&#9733;'.repeat(full) +
    (half ? '<span style="opacity:0.5">&#9733;</span>' : '') +
    '<span style="opacity:0.25">&#9733;</span>'.repeat(empty)
  );
}
function resetSearch() {
  hideSection('results');
  showState(null);
  document.getElementById('apiKeyInput').value = '';
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
function showError(title, msg) {
  document.getElementById('errorTitle').textContent = title;
  document.getElementById('errorMsg').textContent = msg;
  showState('error');
}
// ── UI helpers ────────────────────────────────────────────────────────────────
function showSection(name) {
  if (name === 'results') {
    const el = document.getElementById('resultsSection');
    el.style.display = 'flex';
    el.classList.add('visible');
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}
function hideSection(name) {
  if (name === 'results') {
    const el = document.getElementById('resultsSection');
    el.style.display = 'none';
    el.classList.remove('visible');
  }
}
function showState(name) {
  const ids = { loading: 'loadingState', error: 'errorState', winner: 'winnerState' };
  Object.entries(ids).forEach(([key, id]) => {
    const el = document.getElementById(id);
    el.classList.toggle('active', key === name);
  });
}
function shakeInput() {
  const wrap = document.querySelector('.api-input-wrap');
  wrap.style.animation = 'none';
  wrap.offsetHeight; // reflow
  wrap.style.animation = 'shake 0.4s ease';
  wrap.addEventListener('animationend', () => { wrap.style.animation = ''; }, { once: true });
}
// Inject shake keyframes
const shakeStyle = document.createElement('style');
shakeStyle.textContent = `
  @keyframes shake {
    0%, 100% { transform: translateX(0); }
    20%       { transform: translateX(-8px); }
    40%       { transform: translateX(8px); }
    60%       { transform: translateX(-5px); }
    80%       { transform: translateX(5px); }
  }
`;
document.head.appendChild(shakeStyle);
// Allow pressing Enter in the input field to trigger search
document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('apiKeyInput').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') startSearch();
  });
});
‎index.html‎
+129
Lines changed: 129 additions & 0 deletions
Original file line number	Diff line number	Diff line change
@@ -0,0 +1,129 @@
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Best Taco Shop in San Diego</title>
  <link rel="stylesheet" href="styles.css" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet" />
</head>
<body>
  <div class="hero">
    <div class="hero-bg"></div>
    <div class="floating-tacos" aria-hidden="true">
      <span class="taco t1">🌮</span>
      <span class="taco t2">🌮</span>
      <span class="taco t3">🌮</span>
      <span class="taco t4">🌮</span>
      <span class="taco t5">🌮</span>
    </div>
    <header>
      <div class="logo">🌮 TacoFinder SD</div>
      <div class="badge">Powered by Google</div>
    </header>
    <main>
      <div class="hero-content">
        <p class="eyebrow">San Diego's #1</p>
        <h1>Find the <span class="highlight">Highest-Rated</span> Taco Shop</h1>
        <p class="subtitle">We search Google's real-time ratings to surface the absolute best taco in America's Finest City.</p>
        <div class="api-key-section" id="apiKeySection">
          <div class="api-input-wrap">
            <input
              type="text"
              id="apiKeyInput"
              placeholder="Enter your Google Places API key..."
              autocomplete="off"
              spellcheck="false"
            />
            <button class="btn-search" id="searchBtn" onclick="startSearch()">
              <span class="btn-text">Find Best Taco</span>
              <span class="btn-icon">&#8594;</span>
            </button>
          </div>
          <p class="api-note">
            Need an API key?
            <a href="https://developers.google.com/maps/documentation/places/web-service/get-api-key" target="_blank" rel="noopener">Get one free from Google Cloud</a>.
            Make sure <strong>Places API</strong> is enabled.
          </p>
        </div>
      </div>
    </main>
  </div>
  <!-- Results section -->
  <section class="results-section" id="resultsSection" aria-live="polite">
    <!-- Loading state -->
    <div class="state loading-state" id="loadingState">
      <div class="spinner"></div>
      <p class="loading-text">Searching Google for San Diego's finest taco...</p>
    </div>
    <!-- Error state -->
    <div class="state error-state" id="errorState">
      <div class="error-icon">&#9888;</div>
      <h2 id="errorTitle">Something went wrong</h2>
      <p id="errorMsg">Please check your API key and try again.</p>
      <button class="btn-retry" onclick="resetSearch()">Try Again</button>
    </div>
    <!-- Winner card -->
    <div class="state winner-state" id="winnerState">
      <div class="winner-label">
        <span class="trophy">&#127942;</span> #1 Google-Rated Taco Shop in San Diego
      </div>
      <div class="card" id="winnerCard">
        <div class="card-photo-wrap">
          <img id="winnerPhoto" src="" alt="" class="card-photo" />
          <div class="card-photo-placeholder" id="photoPlaceholder">🌮</div>
        </div>
        <div class="card-body">
          <h2 class="card-name" id="winnerName"></h2>
          <div class="card-rating">
            <div class="stars" id="winnerStars"></div>
            <span class="rating-number" id="winnerRating"></span>
            <span class="rating-count" id="winnerReviews"></span>
          </div>
          <div class="card-meta">
            <div class="meta-item" id="winnerAddressWrap">
              <span class="meta-icon">&#128205;</span>
              <span id="winnerAddress"></span>
            </div>
            <div class="meta-item" id="winnerStatusWrap">
              <span class="meta-icon">&#128337;</span>
              <span id="winnerStatus"></span>
            </div>
            <div class="meta-item" id="winnerPriceWrap">
              <span class="meta-icon">&#128176;</span>
              <span id="winnerPrice"></span>
            </div>
          </div>
          <div class="card-actions">
            <a id="winnerMapsLink" href="#" target="_blank" rel="noopener" class="btn-maps">
              Open in Google Maps
            </a>
            <button class="btn-secondary" onclick="resetSearch()">Search Again</button>
          </div>
        </div>
      </div>
      <p class="results-disclaimer">Results are based on live Google Places ratings at time of search.</p>
    </div>
  </section>
  <footer>
    <p>TacoFinder SD &mdash; Fueled by hunger &amp; Google Places API</p>
  </footer>
  <script src="app.js"></script>
</body>
</html>
‎styles.css‎
+533
Lines changed: 533 additions & 0 deletions
Original file line number	Diff line number	Diff line change
@@ -0,0 +1,533 @@
*, *::before, *::after {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}
:root {
  --orange:  #f97316;
  --red:     #dc2626;
  --yellow:  #fbbf24;
  --dark:    #1a0a00;
  --card-bg: #fff;
  --text:    #1f2937;
  --muted:   #6b7280;
  --border:  #e5e7eb;
  --radius:  1rem;
}
html {
  scroll-behavior: smooth;
}
body {
  font-family: 'Inter', system-ui, sans-serif;
  background: #fff7ed;
  color: var(--text);
  min-height: 100vh;
}
/* ── HERO ────────────────────────────────── */
.hero {
  position: relative;
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.hero-bg {
  position: absolute;
  inset: 0;
  background: linear-gradient(135deg, #7c2d12 0%, #c2410c 40%, #ea580c 70%, #f97316 100%);
  z-index: 0;
}
.hero-bg::after {
  content: '';
  position: absolute;
  inset: 0;
  background: url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23ffffff' fill-opacity='0.04'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E");
}
/* floating tacos */
.floating-tacos {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 1;
}
.taco {
  position: absolute;
  font-size: 2rem;
  opacity: 0.15;
  animation: floatTaco 12s ease-in-out infinite;
  user-select: none;
}
.t1 { top: 10%; left:  5%; animation-delay: 0s;   font-size: 3rem; }
.t2 { top: 20%; right: 8%; animation-delay: 2.5s; font-size: 2.5rem; }
.t3 { top: 60%; left: 12%; animation-delay: 5s;   font-size: 1.8rem; }
.t4 { top: 75%; right: 5%; animation-delay: 1.5s; font-size: 3.5rem; }
.t5 { top: 45%; left: 48%; animation-delay: 3.5s; font-size: 2rem; }
@keyframes floatTaco {
  0%, 100% { transform: translateY(0) rotate(-5deg); }
  50%       { transform: translateY(-20px) rotate(8deg); }
}
/* header */
header {
  position: relative;
  z-index: 2;
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1.5rem 2rem;
}
.logo {
  font-family: 'Bebas Neue', sans-serif;
  font-size: 1.6rem;
  color: #fff;
  letter-spacing: 0.05em;
}
.badge {
  background: rgba(255,255,255,0.15);
  border: 1px solid rgba(255,255,255,0.3);
  color: #fff;
  font-size: 0.75rem;
  font-weight: 600;
  padding: 0.3rem 0.8rem;
  border-radius: 999px;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  backdrop-filter: blur(8px);
}
/* hero main */
main {
  position: relative;
  z-index: 2;
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 3rem 1.5rem 5rem;
}
.hero-content {
  max-width: 680px;
  width: 100%;
  text-align: center;
}
.eyebrow {
  font-size: 0.85rem;
  font-weight: 700;
  letter-spacing: 0.15em;
  text-transform: uppercase;
  color: var(--yellow);
  margin-bottom: 0.75rem;
}
h1 {
  font-family: 'Bebas Neue', sans-serif;
  font-size: clamp(2.8rem, 8vw, 5.5rem);
  line-height: 1.05;
  color: #fff;
  letter-spacing: 0.02em;
  margin-bottom: 1.25rem;
}
.highlight {
  color: var(--yellow);
  text-shadow: 0 2px 12px rgba(251,191,36,0.4);
}
.subtitle {
  font-size: 1.05rem;
  color: rgba(255,255,255,0.8);
  max-width: 520px;
  margin: 0 auto 2.5rem;
  line-height: 1.65;
}
/* API key input */
.api-key-section {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.75rem;
}
.api-input-wrap {
  display: flex;
  width: 100%;
  max-width: 560px;
  gap: 0;
  border-radius: var(--radius);
  overflow: hidden;
  box-shadow: 0 8px 32px rgba(0,0,0,0.3);
}
#apiKeyInput {
  flex: 1;
  padding: 1rem 1.25rem;
  font-size: 0.95rem;
  font-family: 'Inter', monospace;
  border: none;
  outline: none;
  background: #fff;
  color: var(--text);
  min-width: 0;
}
#apiKeyInput::placeholder {
  color: #9ca3af;
}
.btn-search {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 1rem 1.5rem;
  background: var(--yellow);
  color: #7c2d12;
  font-size: 0.95rem;
  font-weight: 700;
  border: none;
  cursor: pointer;
  white-space: nowrap;
  transition: background 0.2s, transform 0.1s;
  letter-spacing: 0.02em;
}
.btn-search:hover  { background: #fcd34d; }
.btn-search:active { transform: scale(0.97); }
.btn-icon {
  font-size: 1.1rem;
  transition: transform 0.2s;
}
.btn-search:hover .btn-icon {
  transform: translateX(3px);
}
.api-note {
  font-size: 0.8rem;
  color: rgba(255,255,255,0.65);
}
.api-note a {
  color: var(--yellow);
  text-decoration: none;
  font-weight: 600;
}
.api-note a:hover {
  text-decoration: underline;
}
/* wave divider */
.hero::after {
  content: '';
  position: absolute;
  bottom: -1px;
  left: 0;
  right: 0;
  height: 80px;
  background: #fff7ed;
  z-index: 2;
  clip-path: ellipse(55% 100% at 50% 100%);
}
/* ── RESULTS SECTION ─────────────────────── */
.results-section {
  display: none;
  padding: 4rem 1.5rem 5rem;
}
.results-section.visible {
  display: flex;
  justify-content: center;
}
.state {
  display: none;
  flex-direction: column;
  align-items: center;
  width: 100%;
  max-width: 680px;
  text-align: center;
}
.state.active {
  display: flex;
}
/* loading */
.spinner {
  width: 52px;
  height: 52px;
  border: 4px solid var(--border);
  border-top-color: var(--orange);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
  margin-bottom: 1.25rem;
}
@keyframes spin {
  to { transform: rotate(360deg); }
}
.loading-text {
  font-size: 1rem;
  color: var(--muted);
  font-weight: 500;
}
/* error */
.error-icon {
  font-size: 3rem;
  margin-bottom: 1rem;
  color: var(--red);
}
.error-state h2 {
  font-size: 1.5rem;
  font-weight: 700;
  margin-bottom: 0.5rem;
  color: var(--text);
}
.error-state p {
  color: var(--muted);
  margin-bottom: 1.5rem;
}
.btn-retry {
  padding: 0.75rem 2rem;
  background: var(--orange);
  color: #fff;
  font-size: 0.95rem;
  font-weight: 600;
  border: none;
  border-radius: var(--radius);
  cursor: pointer;
  transition: background 0.2s;
}
.btn-retry:hover { background: var(--red); }
/* winner */
.winner-label {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  background: linear-gradient(135deg, var(--orange), var(--red));
  color: #fff;
  font-size: 0.85rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  padding: 0.5rem 1.25rem;
  border-radius: 999px;
  margin-bottom: 1.75rem;
  box-shadow: 0 4px 14px rgba(234,88,12,0.35);
}
.trophy { font-size: 1rem; }
/* card */
.card {
  background: var(--card-bg);
  border-radius: calc(var(--radius) * 1.5);
  box-shadow: 0 20px 60px rgba(0,0,0,0.12);
  overflow: hidden;
  width: 100%;
  text-align: left;
  border: 1px solid var(--border);
  animation: cardIn 0.5s cubic-bezier(0.22, 1, 0.36, 1) both;
}
@keyframes cardIn {
  from { opacity: 0; transform: translateY(20px) scale(0.97); }
  to   { opacity: 1; transform: translateY(0) scale(1); }
}
.card-photo-wrap {
  position: relative;
  height: 240px;
  background: linear-gradient(135deg, #fed7aa, #fdba74);
  overflow: hidden;
}
.card-photo {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: none;
}
.card-photo.loaded {
  display: block;
}
.card-photo-placeholder {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 6rem;
  opacity: 0.4;
}
.card-body {
  padding: 1.75rem 2rem 2rem;
}
.card-name {
  font-size: 1.75rem;
  font-weight: 800;
  color: var(--text);
  margin-bottom: 0.75rem;
  line-height: 1.2;
}
.card-rating {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 1.25rem;
}
.stars {
  display: flex;
  gap: 2px;
  color: var(--yellow);
  font-size: 1.15rem;
}
.rating-number {
  font-size: 1.1rem;
  font-weight: 700;
  color: var(--text);
}
.rating-count {
  font-size: 0.875rem;
  color: var(--muted);
}
.card-meta {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
  margin-bottom: 1.75rem;
}
.meta-item {
  display: flex;
  align-items: flex-start;
  gap: 0.6rem;
  font-size: 0.9rem;
  color: #374151;
}
.meta-item[hidden] {
  display: none;
}
.meta-icon {
  flex-shrink: 0;
  font-size: 1rem;
  line-height: 1.4;
}
.card-actions {
  display: flex;
  gap: 0.75rem;
  flex-wrap: wrap;
}
.btn-maps {
  display: inline-flex;
  align-items: center;
  padding: 0.75rem 1.5rem;
  background: linear-gradient(135deg, var(--orange), var(--red));
  color: #fff;
  font-size: 0.9rem;
  font-weight: 700;
  text-decoration: none;
  border-radius: var(--radius);
  transition: opacity 0.2s, transform 0.1s;
  box-shadow: 0 4px 12px rgba(234,88,12,0.3);
}
.btn-maps:hover  { opacity: 0.9; }
.btn-maps:active { transform: scale(0.97); }
.btn-secondary {
  padding: 0.75rem 1.5rem;
  background: transparent;
  color: var(--muted);
  font-size: 0.9rem;
  font-weight: 600;
  border: 1.5px solid var(--border);
  border-radius: var(--radius);
  cursor: pointer;
  transition: border-color 0.2s, color 0.2s;
}
.btn-secondary:hover {
  border-color: var(--orange);
  color: var(--orange);
}
.results-disclaimer {
  margin-top: 1.25rem;
  font-size: 0.75rem;
  color: var(--muted);
}
/* ── FOOTER ──────────────────────────────── */
footer {
  text-align: center;
  padding: 2rem 1.5rem;
  font-size: 0.8rem;
  color: #9ca3af;
  border-top: 1px solid var(--border);
}
/* ── RESPONSIVE ──────────────────────────── */
@media (max-width: 520px) {
  header { padding: 1rem 1.25rem; }
  .api-input-wrap {
    flex-direction: column;
    border-radius: var(--radius);
  }
  #apiKeyInput {
    border-radius: var(--radius) var(--radius) 0 0;
    padding: 0.9rem 1rem;
  }
  .btn-search {
    border-radius: 0 0 var(--radius) var(--radius);
    justify-content: center;
    padding: 0.9rem 1rem;
  }
  .card-body { padding: 1.25rem 1.25rem 1.5rem; }
  .card-name { font-size: 1.4rem; }
  .card-photo-wrap { height: 180px; }
  .card-actions { flex-direction: column; }
  .btn-maps, .btn-secondary { text-align: center; justify-content: center; }
}
