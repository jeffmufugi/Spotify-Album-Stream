// fetch, but it tries up to three times when a site is slow, busy or briefly down. Any other answer, like "not found", comes
// straight back. A site that keeps failing isn't asked again and again, so the update still ends on time.
const TRIES = 3;
const PAUSE = 3000;
const MOST_REPEATS = 30; // For each site
const repeats = new Map();

const wait = (time) => new Promise((resolve) => setTimeout(resolve, time));

// The same for a lookup that does its own asking.
export const steady = async (run, { pause = PAUSE } = {}) => {
  for (let tries = 1; ; tries += 1) {
    try {
      return await run();
    } catch (error) {
      if (tries === TRIES) throw error;
    }
    await wait(pause * tries);
  }
};

const isBrief = ({ status }) => status === 429 || status >= 500;

// `again` lists other answers worth another try. `mayRepeat` can say no, like when the next try would cost money.
export const steadyFetch = async (url, { timeout = 15000, again = [], mayRepeat = () => true, pause = PAUSE, ...options } = {}) => {
  const { host } = new URL(url);
  for (let tries = 1; ; tries += 1) {
    const canRepeat = () => tries < TRIES && (repeats.get(host) ?? 0) < MOST_REPEATS && mayRepeat();
    try {
      const response = await fetch(url, { ...options, signal: AbortSignal.timeout(timeout) });
      const body = await response.arrayBuffer(); // All of it, as a site can also stall halfway
      if (!(isBrief(response) || again.includes(response.status)) || !canRepeat()) return new Response(body, { status: response.status, headers: response.headers });
    } catch (error) {
      if (!canRepeat()) throw error;
    }
    repeats.set(host, (repeats.get(host) ?? 0) + 1);
    await wait(pause * tries);
  }
};
