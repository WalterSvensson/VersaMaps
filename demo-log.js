// A made-up log for dashboard.html: three months of map visits, mainly in Germany and its neighbours.
// Everyday visits go to cities. Invented news stories draw extra visits and searches to one place after another.
const DEMO_DAYS = 91;

// longitude, latitude, share of the everyday visits
const DEMO_CITIES = [
  [13.40, 52.52, 18], [9.99, 53.55, 11], [11.58, 48.14, 10], [6.96, 50.94, 8], [8.68, 50.11, 7], [9.18, 48.78, 6],
  [6.78, 51.23, 5], [12.37, 51.34, 5], [7.47, 51.51, 4], [8.80, 53.08, 4], [13.74, 51.05, 4], [9.73, 52.37, 4],
  [11.08, 49.45, 4], [7.85, 48.00, 2], [10.13, 54.32, 2], [12.10, 54.09, 2], [11.03, 50.98, 2],
  [16.37, 48.21, 4], [8.54, 47.37, 3], [4.90, 52.37, 3], [14.42, 50.09, 2], [4.35, 50.85, 2], [2.35, 48.86, 2],
  [12.57, 55.68, 1], [16.93, 52.41, 1], [6.13, 49.61, 1], [13.04, 47.81, 1]
];

// All stories are invented. Each place is [longitude, latitude, day of the story on which it gets interesting].
const DEMO_STORIES = [
  { title: 'Storm on the North Sea coast', day: 4, days: 5, visits: 70, places: [[8.9, 54.5, 0], [8.58, 53.55, 1]] },
  { title: 'Football final in Dortmund', day: 13, days: 3, visits: 90, places: [[7.47, 51.51, 0]] },
  { title: 'Flood moves down the Elbe', day: 20, days: 9, visits: 80, places: [[14.42, 50.09, 0], [13.74, 51.05, 2], [11.63, 52.12, 5]] },
  { title: 'Trade fair in Hanover', day: 32, days: 5, visits: 45, places: [[9.73, 52.37, 0]] },
  { title: 'Music festival in Munich', day: 40, days: 4, visits: 75, places: [[11.58, 48.14, 0]] },
  { title: 'Railway closed near Cologne', day: 47, days: 6, visits: 60, places: [[6.96, 50.94, 0], [6.08, 50.78, 2]] },
  { title: 'Cycling race through the Alps', day: 56, days: 6, visits: 70, places: [[13.04, 47.81, 0], [11.39, 47.27, 2], [8.54, 47.37, 4]] },
  { title: 'Power cut in Berlin', day: 65, days: 3, visits: 120, places: [[13.40, 52.52, 0]] },
  { title: 'Bridge to Rügen closed', day: 71, days: 4, visits: 60, places: [[13.09, 54.31, 0]] },
  { title: 'Penguin escapes from Leipzig zoo', day: 78, days: 4, visits: 95, places: [[12.37, 51.34, 0]] },
  { title: 'Summit in Strasbourg', day: 84, days: 5, visits: 65, places: [[7.75, 48.57, 0]] }
];

// How busy each hour of the day is
const DEMO_HOURS = [2, 1, 1, 1, 1, 2, 5, 9, 11, 10, 9, 9, 12, 11, 8, 8, 9, 10, 11, 13, 14, 12, 8, 4];

// A random generator with a fixed start, so that the demo looks the same each time
function createRandom(seed) {
  const random = () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
  const between = (min, max) => min + random() * (max - min);
  const spread = (width) => (random() + random() + random() - 1.5) * width; // mostly near 0
  const pick = (list, weight) => {
    let rest = random() * list.reduce((sum, item) => sum + weight(item), 0);
    return list.find((item) => (rest -= weight(item)) < 0) ?? list.at(-1);
  };
  return { random, between, spread, pick };
}

const demoDayStart = (now, day) => {
  const today = new Date(now);
  return new Date(today.getFullYear(), today.getMonth(), today.getDate() - DEMO_DAYS + 1 + day);
};

// Returns events like those of readEvents() in tile-log.js.
function createDemoLog(now = Date.now()) {
  const { random, between, spread, pick } = createRandom(20);

  const dayStart = (day) => demoDayStart(now, day);
  const events = [];

  // One visitor looks at a place and zooms in step by step. Each step loads the four nearest tiles.
  function visit(day, longitude, latitude, firstZoom, lastZoom) {
    const date = dayStart(day);
    const hour = pick([...DEMO_HOURS.keys()], (index) => DEMO_HOURS[index]);
    let minute = Math.floor(random() * 60);
    const sine = Math.sin(latitude * Math.PI / 180);
    const column = longitude / 360 + 0.5;
    const row = 0.5 - Math.log((1 + sine) / (1 - sine)) / (4 * Math.PI);
    for (let zoom = firstZoom; zoom <= lastZoom; zoom++) {
      const time = new Date(date.getFullYear(), date.getMonth(), date.getDate(), hour, minute).getTime();
      if (time > now) return;
      const x = Math.round(column * 2 ** zoom);
      const y = Math.round(row * 2 ** zoom);
      for (const [dx, dy] of [[-1, -1], [0, -1], [-1, 0], [0, 0]]) {
        events.push({ time, tile: `${zoom}/${x + dx}/${y + dy}`, zoom, bytes: Math.round(between(15000, 70000)) });
      }
      if (random() < 0.5) minute++;
    }
  }

  for (let day = 0; day < DEMO_DAYS; day++) {
    const weekend = [0, 6].includes(dayStart(day).getDay());
    const everyday = (25 + day * 0.3) * (weekend ? 0.6 : 1) * between(0.8, 1.2); // slowly growing
    for (let i = 0; i < everyday; i++) {
      const [longitude, latitude] = pick(DEMO_CITIES, (city) => city[2]);
      const first = random() < 0.3 ? 5 : 7;
      visit(day, longitude + spread(0.8), latitude + spread(0.5), first, first + Math.floor(between(1, 4)));
    }
    for (const story of DEMO_STORIES) {
      const age = day - story.day;
      if (age < 0 || age >= story.days) continue;
      const places = story.places.filter((place) => place[2] <= age);
      const interest = story.visits * between(0.8, 1.2) * (1 - age / story.days * 0.7); // fades slowly
      for (let i = 0; i < interest; i++) {
        // The newest place is the most interesting one
        const [longitude, latitude] = pick(places, (place) => place === places.at(-1) ? 4 : 1);
        visit(day, longitude + spread(0.25), latitude + spread(0.15), 7, 7 + Math.floor(between(2, 6)));
      }
    }
  }

  return events.sort((a, b) => a.time - b.time);
}

// ---- Searches ----

// What people search for every day: search term, name of the place found, longitude, latitude, share
const DEMO_SEARCHES = [
  ['Berlin', 'Berlin', 13.395, 52.517, 14], ['Hamburg', 'Hamburg', 10.000, 53.550, 9], ['München', 'München', 11.575, 48.137, 9],
  ['Köln', 'Köln', 6.960, 50.938, 6], ['Frankfurt', 'Frankfurt am Main', 8.682, 50.111, 6], ['Stuttgart', 'Stuttgart', 9.180, 48.778, 5],
  ['Düsseldorf', 'Düsseldorf', 6.776, 51.225, 4], ['Leipzig', 'Leipzig', 12.375, 51.340, 4], ['Dresden', 'Dresden', 13.738, 51.049, 3],
  ['Bremen', 'Bremen', 8.807, 53.076, 3], ['Nürnberg', 'Nürnberg', 11.077, 49.454, 3], ['Freiburg', 'Freiburg im Breisgau', 7.850, 47.996, 2],
  ['Berlin Hbf', 'Berlin Hauptbahnhof', 13.369, 52.525, 4], ['Hauptbahnhof Hamburg', 'Hamburg Hauptbahnhof', 10.007, 53.553, 3],
  ['Brandenburger Tor', 'Brandenburger Tor', 13.378, 52.516, 4], ['Reeperbahn', 'Reeperbahn', 9.960, 53.550, 2],
  ['Elbphilharmonie', 'Elbphilharmonie', 9.984, 53.541, 2], ['Kölner Dom', 'Kölner Dom', 6.958, 50.941, 3],
  ['Neuschwanstein', 'Schloss Neuschwanstein', 10.750, 47.558, 3], ['Flughafen Frankfurt', 'Flughafen Frankfurt am Main', 8.571, 50.038, 3],
  ['Zugspitze', 'Zugspitze', 10.985, 47.421, 2], ['Bodensee', 'Bodensee', 9.375, 47.650, 2], ['Sylt', 'Sylt', 8.330, 54.900, 2],
  ['Wien', 'Wien', 16.372, 48.208, 3], ['Zürich', 'Zürich', 8.541, 47.374, 2], ['Amsterdam', 'Amsterdam', 4.900, 52.373, 2],
  ['Prag', 'Praha', 14.421, 50.087, 2], ['Paris', 'Paris', 2.352, 48.857, 2], ['Eiffelturm', 'Tour Eiffel', 2.295, 48.858, 1]
];

// What people search for because of each story in DEMO_STORIES, in the same order:
// search term, name of the place found, longitude, latitude, day of the story on which it gets interesting
const DEMO_STORY_SEARCHES = [
  [['Husum', 'Husum', 9.051, 54.477, 0], ['St. Peter-Ording', 'Sankt Peter-Ording', 8.640, 54.304, 0], ['Büsum', 'Büsum', 8.859, 54.130, 0], ['Bremerhaven', 'Bremerhaven', 8.581, 53.552, 1]],
  [['Westfalenstadion', 'Signal Iduna Park', 7.452, 51.493, 0], ['Dortmund', 'Dortmund', 7.465, 51.514, 0], ['Dortmund Hbf', 'Dortmund Hauptbahnhof', 7.459, 51.518, 0]],
  [['Usti nad Labem', 'Ústí nad Labem', 14.032, 50.661, 0], ['Dresden', 'Dresden', 13.738, 51.049, 2], ['Pirna', 'Pirna', 13.940, 50.962, 2], ['Meißen', 'Meißen', 13.474, 51.163, 3], ['Wittenberg', 'Lutherstadt Wittenberg', 12.648, 51.867, 5], ['Magdeburg', 'Magdeburg', 11.640, 52.131, 5]],
  [['Messe Hannover', 'Messegelände Hannover', 9.805, 52.322, 0], ['Hannover', 'Hannover', 9.738, 52.374, 0], ['Laatzen', 'Laatzen', 9.800, 52.310, 1]],
  [['Olympiapark', 'Olympiapark München', 11.552, 48.175, 0], ['Marienplatz', 'Marienplatz', 11.576, 48.137, 0], ['Olympiastadion', 'Olympiastadion München', 11.547, 48.173, 1]],
  [['Köln Hbf', 'Köln Hauptbahnhof', 6.959, 50.943, 0], ['Düren', 'Düren', 6.482, 50.804, 1], ['Aachen Hbf', 'Aachen Hauptbahnhof', 6.091, 50.768, 2]],
  [['Salzburg', 'Salzburg', 13.046, 47.798, 0], ['Großglockner', 'Großglockner', 12.694, 47.074, 1], ['Innsbruck', 'Innsbruck', 11.394, 47.268, 2], ['Arlbergpass', 'Arlbergpass', 10.211, 47.130, 3], ['Zürich', 'Zürich', 8.541, 47.374, 4]],
  [['Kreuzberg', 'Kreuzberg', 13.402, 52.498, 0], ['Neukölln', 'Neukölln', 13.435, 52.481, 0], ['Friedrichshain', 'Friedrichshain', 13.450, 52.512, 0], ['Alexanderplatz', 'Alexanderplatz', 13.413, 52.522, 1]],
  [['Rügenbrücke', 'Rügenbrücke', 13.112, 54.308, 0], ['Stralsund', 'Stralsund', 13.090, 54.310, 0], ['Rügen', 'Rügen', 13.400, 54.430, 0], ['Binz', 'Ostseebad Binz', 13.610, 54.400, 1]],
  [['Zoo Leipzig', 'Zoo Leipzig', 12.371, 51.349, 0], ['Rosental Leipzig', 'Rosental', 12.355, 51.352, 1], ['Leipzig', 'Leipzig', 12.375, 51.340, 0]],
  [['Straßburg', 'Strasbourg', 7.750, 48.573, 0], ['Europaparlament', 'Parlement européen', 7.769, 48.597, 0], ['Kehl', 'Kehl', 7.809, 48.573, 1]]
];

// Returns a log like that of readSearchLog() in search-log.js.
function createDemoSearchLog(now = Date.now()) {
  const { random, between, pick } = createRandom(7);
  const log = { requests: [], searches: [] };

  function search(day, [term, place, longitude, latitude]) {
    const date = demoDayStart(now, day);
    const hour = pick([...DEMO_HOURS.keys()], (index) => DEMO_HOURS[index]);
    const time = new Date(date.getFullYear(), date.getMonth(), date.getDate(), hour, Math.floor(random() * 60)).getTime();
    if (time > now) return;
    // Fast typing needs one request, slow typing more. Some people give up without choosing a place.
    log.requests.push({ time, count: 1 + Math.floor(random() * Math.min(6, term.length - 1)) });
    if (random() > 0.12) log.searches.push({ time, term, place, longitude, latitude });
  }

  for (let day = 0; day < DEMO_DAYS; day++) {
    const weekend = [0, 6].includes(demoDayStart(now, day).getDay());
    const everyday = (18 + day * 0.2) * (weekend ? 0.6 : 1) * between(0.8, 1.2); // slowly growing
    for (let i = 0; i < everyday; i++) search(day, pick(DEMO_SEARCHES, (item) => item[4]));
    DEMO_STORIES.forEach((story, index) => {
      const age = day - story.day;
      if (age < 0 || age >= story.days) return;
      const terms = DEMO_STORY_SEARCHES[index].filter((item) => item[4] <= age);
      const newest = Math.max(...terms.map((item) => item[4]));
      const interest = story.visits * 0.6 * between(0.8, 1.2) * (1 - age / story.days * 0.7); // fades slowly
      for (let i = 0; i < interest; i++) search(day, pick(terms, (item) => item[4] === newest ? 3 : 1));
    });
  }

  log.requests.sort((a, b) => a.time - b.time);
  log.searches.sort((a, b) => a.time - b.time);
  return log;
}
