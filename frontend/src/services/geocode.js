// Reverse geocoding with Nominatim: cached, and at most one request per second.
const cache = new Map();
let queue = Promise.resolve();
let last = 0;

export function reverseGeocode(lat, lng) {
  const key = `${lat.toFixed(4)},${lng.toFixed(4)}`;
  if (cache.has(key)) return Promise.resolve(cache.get(key));
  const task = queue.then(async () => {
    const wait = 1100 - (Date.now() - last);
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    last = Date.now();
    const response = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`);
    if (!response.ok) throw new Error('Address lookup failed');
    const address = (await response.json()).display_name || '';
    cache.set(key, address);
    return address;
  });
  queue = task.catch(() => {});
  return task;
}
