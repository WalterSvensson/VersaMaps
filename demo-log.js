// A made-up log for dashboard.html: three months of map visits, mainly in Germany and its neighbours.
// Everyday visits go to cities. Invented news stories draw extra visits to one place after another.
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

// Returns { events, stories }. The events look like those of readEvents() in tile-log.js.
function createDemoLog(now = Date.now()) {
  // A random generator with a fixed start, so that the demo looks the same each time
  let seed = 20;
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

  const today = new Date(now);
  const dayStart = (day) => new Date(today.getFullYear(), today.getMonth(), today.getDate() - DEMO_DAYS + 1 + day);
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

  return {
    events: events.sort((a, b) => a.time - b.time),
    stories: DEMO_STORIES.map(({ title, day, days, places }) => ({
      title,
      start: dayStart(day).getTime(),
      end: dayStart(day + days).getTime(),
      center: [0, 1].map((axis) => places.reduce((sum, place) => sum + place[axis], 0) / places.length)
    }))
  };
}
