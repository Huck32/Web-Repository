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
