// The log of searches for places, written by counter.html and shown by dashboard.html.
// It is kept in this browser (localStorage) and never sent anywhere.
//   versamaps:search:<minute>  the searches of that minute (since 1970), as JSON:
//     { requests: number of requests to the search server,
//       found: [[search term, name of the chosen place, longitude, latitude], ...] }
const SEARCH_PREFIX = 'versamaps:search:';

function updateSearchLog(change) {
  const key = SEARCH_PREFIX + Math.floor(Date.now() / 60000);
  const entry = JSON.parse(localStorage.getItem(key)) ?? { requests: 0, found: [] };
  change(entry);
  localStorage.setItem(key, JSON.stringify(entry));
}

function recordSearchRequest() {
  updateSearchLog((entry) => { entry.requests++; });
}

function recordSearch(term, place, longitude, latitude) {
  updateSearchLog((entry) => { entry.found.push([term, place, longitude, latitude]); });
}

// Returns { requests: [{ time, count }], searches: [{ time, term, place, longitude, latitude }] }, oldest first.
// The time is exact to the minute.
function readSearchLog() {
  const log = { requests: [], searches: [] };
  const minutes = Object.keys(localStorage)
    .filter((key) => key.startsWith(SEARCH_PREFIX))
    .map((key) => Number(key.slice(SEARCH_PREFIX.length)))
    .sort((a, b) => a - b);
  for (const minute of minutes) {
    const time = minute * 60000;
    const { requests, found } = JSON.parse(localStorage.getItem(SEARCH_PREFIX + minute));
    if (requests) log.requests.push({ time, count: requests });
    log.searches.push(...found.map(([term, place, longitude, latitude]) => ({ time, term, place, longitude, latitude })));
  }
  return log;
}

function deleteSearchLog() {
  for (const key of Object.keys(localStorage)) {
    if (key.startsWith(SEARCH_PREFIX)) localStorage.removeItem(key);
  }
}

// "berlin " and "Berlin" are the same search term.
const termKey = (term) => term.trim().toLowerCase();
const placeKey = ({ place, longitude, latitude }) => `${place}|${longitude.toFixed(3)}|${latitude.toFixed(3)}`;

// Creates a grey map with a circle for each place that was found.
// show(searches, isActive) draws them. Places without an active search are grey.
// onSelect gets the key of a clicked place, or null for a click next to the places.
function createSearchMap(options, onSelect) {
  const map = new maplibregl.Map({ style: 'https://tiles.versatiles.org/assets/styles/gray/style.json', ...options });
  map.addControl(new maplibregl.NavigationControl());

  let data = { type: 'FeatureCollection', features: [] };
  map.on('load', () => {
    map.addSource('places', { type: 'geojson', data });
    map.addLayer({
      id: 'places',
      type: 'circle',
      source: 'places',
      layout: { 'circle-sort-key': ['get', 'order'] },
      paint: {
        'circle-radius': ['get', 'radius'],
        'circle-color': ['case', ['get', 'active'], '#9d35ff', '#8a8a92'],
        'circle-opacity': ['case', ['get', 'active'], 0.65, 0.2],
        'circle-stroke-color': '#fff',
        'circle-stroke-width': 1.5,
        'circle-stroke-opacity': ['case', ['get', 'active'], 1, 0.4]
      }
    });
  });

  const popup = new maplibregl.Popup({ closeButton: false, closeOnClick: false, maxWidth: '260px' });
  map.on('mousemove', 'places', ({ features }) => {
    const { name, count } = features[0].properties;
    map.getCanvas().style.cursor = 'pointer';
    popup.setLngLat(features[0].geometry.coordinates).setText(`${name}: found ${count.toLocaleString('de')}×`).addTo(map);
  });
  map.on('mouseleave', 'places', () => { map.getCanvas().style.cursor = ''; popup.remove(); });
  map.on('click', ({ point }) => {
    const [feature] = map.getLayer('places') ? map.queryRenderedFeatures(point, { layers: ['places'] }) : [];
    onSelect(feature?.properties.key ?? null);
  });

  return {
    map,
    show(searches, isActive) {
      const places = new Map();
      for (const search of searches) {
        const key = placeKey(search);
        const place = places.get(key) ?? { search, all: 0, active: 0 };
        place.all++;
        if (isActive(search)) place.active++;
        places.set(key, place);
      }
      const max = [...places.values()].reduce((highest, { all }) => Math.max(highest, all), 1);
      data = {
        type: 'FeatureCollection',
        features: [...places].map(([key, { search, all, active }]) => ({
          type: 'Feature',
          geometry: { type: 'Point', coordinates: [search.longitude, search.latitude] },
          properties: {
            key,
            name: search.place,
            count: active || all,
            active: active > 0,
            radius: 4 + 20 * Math.sqrt((active || all) / max), // the area shows the number of searches
            order: (active ? 1e6 : 0) - all // small circles on top of big ones
          }
        }))
      };
      map.getSource('places')?.setData(data);
      popup.remove();
    }
  };
}
