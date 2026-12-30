// The log of loaded map tiles, shared by tile-counter.html, heatmap.html and dashboard.html.
// It is kept in this browser (localStorage) and never sent anywhere.
//   tile:z/x/y              how often a tile was loaded
//   versamaps:log:<minute>  the tiles loaded in that minute (since 1970), as "z/x/y/bytes z/x/y/bytes ..."
const COUNT_PREFIX = 'tile:';
const TIME_PREFIX = 'versamaps:log:';
const MINUTE = 60000;

function recordTile(z, x, y, bytes) {
  const countKey = `${COUNT_PREFIX}${z}/${x}/${y}`;
  const timeKey = TIME_PREFIX + Math.floor(Date.now() / MINUTE);
  const earlier = localStorage.getItem(timeKey);
  localStorage.setItem(countKey, Number(localStorage.getItem(countKey)) + 1);
  localStorage.setItem(timeKey, `${earlier ? `${earlier} ` : ''}${z}/${x}/${y}/${bytes}`);
}

const logKeys = (prefix) => Object.keys(localStorage).filter((key) => key.startsWith(prefix));

// Map of "z/x/y" to the number of loads, over all time.
function readCounts() {
  return new Map(logKeys(COUNT_PREFIX).map((key) => [key.slice(COUNT_PREFIX.length), Number(localStorage.getItem(key))]));
}

// List of { time, tile, zoom, bytes }, oldest first. The time is exact to the minute.
function readEvents() {
  return logKeys(TIME_PREFIX)
    .map((key) => [Number(key.slice(TIME_PREFIX.length)) * MINUTE, localStorage.getItem(key)])
    .sort(([a], [b]) => a - b)
    .flatMap(([time, entries]) => entries.split(' ').map((entry) => {
      const [z, x, y, bytes] = entry.split('/');
      return { time, tile: `${z}/${x}/${y}`, zoom: Number(z), bytes: Number(bytes) };
    }));
}

function deleteLog() {
  for (const key of [...logKeys(COUNT_PREFIX), ...logKeys(TIME_PREFIX)]) localStorage.removeItem(key);
}

// Calls back when a tile counter in another tab has logged tiles.
function onLogChange(callback) {
  let timer;
  window.addEventListener('storage', () => { clearTimeout(timer); timer = setTimeout(callback, 300); });
}

// ---- Heatmap ----

const HEAT_COLORS = ['#2c7bb6', '#abd9e9', '#ffffbf', '#fdae61', '#d7191c']; // rare to often
const HEAT_GRADIENT = `linear-gradient(90deg, ${HEAT_COLORS})`;

// Tiles of different zoom levels overlap. This splits them into areas that do not,
// each with the sum of all loaded tiles that cover it.
function toAreas(counts) {
  const split = new Set(); // tiles that contain smaller loaded tiles
  for (const key of counts.keys()) {
    let [z, x, y] = key.split('/').map(Number);
    while (z > 0) {
      z--; x >>= 1; y >>= 1;
      split.add(`${z}/${x}/${y}`);
    }
  }

  const areas = [];
  function visit(z, x, y, sum) {
    const key = `${z}/${x}/${y}`;
    sum += counts.get(key) ?? 0;
    if (split.has(key)) {
      for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) visit(z + 1, 2 * x + dx, 2 * y + dy, sum);
    } else if (sum > 0) {
      areas.push({ z, x, y, sum });
    }
  }
  visit(0, 0, 0, 0);
  return areas;
}

function toFeature({ z, x, y, sum }, max) {
  const longitude = (column) => column / 2 ** z * 360 - 180;
  const latitude = (row) => Math.atan(Math.sinh(Math.PI * (1 - 2 * row / 2 ** z))) * 180 / Math.PI;
  const [west, east, north, south] = [longitude(x), longitude(x + 1), latitude(y), latitude(y + 1)];
  return {
    type: 'Feature',
    // The scale is logarithmic, so that a few very popular places do not turn all others blue.
    properties: { sum, heat: max > 1 ? Math.log(sum) / Math.log(max) : 0 },
    geometry: { type: 'Polygon', coordinates: [[[west, south], [east, south], [east, north], [west, north], [west, south]]] }
  };
}

// Creates a grey map with the heatmap on top. show(counts) draws the counts and returns the highest sum.
function createHeatmap(options) {
  const map = new maplibregl.Map({
    style: 'https://tiles.versatiles.org/assets/styles/gray/style.json',
    center: [10, 50], // longitude, latitude
    zoom: 3,
    ...options
  });
  map.addControl(new maplibregl.NavigationControl());

  let data = { type: 'FeatureCollection', features: [] };
  map.on('load', () => {
    map.addSource('heat', { type: 'geojson', tolerance: 0, data });
    map.addLayer({
      id: 'heat',
      type: 'fill',
      source: 'heat',
      paint: {
        'fill-color': ['interpolate', ['linear'], ['get', 'heat'], ...HEAT_COLORS.flatMap((color, i) => [i / (HEAT_COLORS.length - 1), color])],
        'fill-opacity': 0.6,
        'fill-antialias': false
      }
    }, map.getStyle().layers.find(({ type }) => type === 'symbol')?.id); // below the labels
  });

  const popup = new maplibregl.Popup({ closeButton: false, closeOnClick: false });
  function showCount({ lngLat, features }) {
    popup.setLngLat(lngLat).setText(`Loaded ${features[0].properties.sum.toLocaleString('en')}×`).addTo(map);
  }
  map.on('mousemove', 'heat', showCount);
  map.on('click', 'heat', showCount);
  map.on('mouseleave', 'heat', () => popup.remove());

  return {
    show(counts) {
      const areas = toAreas(counts);
      const max = areas.reduce((highest, { sum }) => Math.max(highest, sum), 0);
      data = { type: 'FeatureCollection', features: areas.map((area) => toFeature(area, max)) };
      map.getSource('heat')?.setData(data);
      popup.remove();
      return max;
    }
  };
}
