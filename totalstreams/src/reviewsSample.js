// Made-up ratings and reviews, to look at the design on this computer. Never part of the live site. It follows
// the same rules as supabase/reviews.sql, and what's typed here stays in this browser.
const KEY = "sampleReviews";
const WAIT = 250; // About as long as the real thing
const PAGE = 6;
const read = () => ({ handle: null, mine: {}, reported: {}, verdicts: {}, banned: [], words: ["badword"], ...JSON.parse(localStorage.getItem(KEY) ?? "{}") });
const write = (next) => localStorage.setItem(KEY, JSON.stringify(next));
const refuse = (message) => {
  throw Object.assign(new Error(message), { code: "P0001" });
};

const PEOPLE = ["sample_maya", "sample_dre", "sample_kofi", "sample_lena", "sample_jules", "sample_tobi", "sample_ana", "sample_rio", "sample_noor", "sample_cam"];
const WORDS = [
  [10, "No skips. I looked for one and I'm still looking."],
  [9, "Played it once out of curiosity. It's been three days."],
  [8, "The back half is where it really opens up. Give it two full listens before you decide anything."],
  [7, "Good album, great headphones album, perfect train album."],
  [6, "Half of this is on my playlist already and the other half I will never think about again."],
  [9, "Sounds like driving home at 2am with nowhere to be."],
  [4, "Everyone told me it would grow on me. It did not."],
  [8, "The production is carrying and I don't even mind."],
  [10, "Texted four people about track three. Nobody answered. Their loss."],
  [5, "It's fine. That's the review."],
  [7, "I miss the old sound, but I get why they moved on. The slower songs are the best thing here, and I wish there were more of them. Would still see it live tomorrow."],
];
const numberOf = (text) => [...text].reduce((hash, letter) => (Math.imul(hash, 31) + letter.charCodeAt(0)) >>> 0, 7);

const seedOf = (album) => {
  const n = numberOf(album);
  const size = [0, 3, 46, 128, 212, 87][n % 6];
  const middle = 6 + (n % 3);
  const spread = Array.from({ length: 10 }, (_, i) => Math.round((size / 3.2) * Math.exp(-((i + 1 - middle) ** 2) / 6)));
  if (size === 3) spread.splice(0, 10, 0, 0, 0, 0, 0, 0, 1, 1, 1, 0);
  const reviews = WORDS.map((_, i) => WORDS[(i + n) % WORDS.length])
    .slice(0, size === 0 ? 0 : size === 3 ? 2 : 6 + (n % 5))
    .map(([stars, words], i) => ({ id: `${album}#${i}`, handle: PEOPLE[(i + n) % PEOPLE.length], stars, words, at: new Date(Date.now() - (i * i * 9 + i * 5 + 2) * 36e5).toISOString() }));
  return { spread, reviews };
};

const findProblem = (text, words) => {
  const simple = text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[013457@$]/g, (sign) => ({ 0: "o", 1: "i", 3: "e", 4: "a", 5: "s", 7: "t", "@": "a", $: "s" })[sign]);
  if (/https?:\/\/|www\.|[a-z0-9-]\.(com|net|org|io|co|me|ly|gg|xyz|ru|tv|app|link|shop|site)\b/i.test(text)) return "Links aren't allowed in reviews.";
  if (words.some((word) => new RegExp(`(?<![a-z0-9])${word}(e?s)?(?![a-z0-9])`).test(simple))) return "That has a word we don't allow here.";
  return null;
};

const actions = {
  see_reviews: ({ album, before }) => {
    const state = read();
    const { spread, reviews } = seedOf(album);
    const mine = state.mine[album];
    if (mine) spread[mine.stars - 1] += 1;
    const count = spread.reduce((sum, n) => sum + n, 0);
    const shown = reviews.filter(({ id, handle }) => state.verdicts[id] !== "hidden" && !state.banned.includes(handle));
    const rest = shown.filter(({ at }) => !before || at < before);
    return {
      handle: state.handle,
      mine: mine ?? null,
      count,
      average: count ? spread.reduce((sum, n, i) => sum + n * (i + 1), 0) / count : null,
      spread,
      written: shown.length + (mine?.words ? 1 : 0),
      reviews: rest.slice(0, PAGE).map((review) => ({ ...review, reported: Boolean(state.reported[review.id]) })),
      more: rest.length > PAGE,
    };
  },
  claim_handle: ({ wanted }) => {
    const state = read();
    if (!/^[a-z0-9_]{3,20}$/.test(wanted)) refuse("Use 3 to 20 letters, numbers or _.");
    if (PEOPLE.includes(wanted) || /admin|euphonia|moderator/.test(wanted)) refuse("That username is taken.");
    if (state.words.some((word) => wanted.includes(word))) refuse("Pick another username.");
    write({ ...state, handle: wanted });
    return wanted;
  },
  save_review: ({ album, info, stars, words }) => {
    const state = read();
    if (!state.handle) refuse("Pick a username first.");
    const problem = findProblem(words, state.words);
    if (problem) refuse(problem);
    write({ ...state, mine: { ...state.mine, [album]: { stars, words: words.trim(), at: state.mine[album]?.at ?? new Date().toISOString(), info } } });
  },
  remove_review: ({ album }) => {
    const { mine, ...state } = read();
    delete mine[album];
    write({ ...state, mine });
  },
  report_review: ({ review, why }) => {
    const state = read();
    write({ ...state, reported: { ...state.reported, [review]: why } });
  },
  admin_reviews: () => {
    const state = read();
    const examples = [
      { id: "example#1", handle: "sample_spammer", stars: 10, words: "Get free plays today, message me for the deal", album: "GIRLJUNK MIXTAPE", artist: "Doja Cat", reports: 4, why: ["spam"], state: "hidden" },
      { id: "example#2", handle: "sample_dre", stars: 1, words: "Worst thing I've heard this year and I heard my own demo.", album: "ICEMAN", artist: "Drake", reports: 1, why: ["other"], state: "ok" },
    ];
    const mine = Object.entries(state.reported).map(([id, why]) => {
      const [album, index] = id.split("#");
      return { ...seedOf(album).reviews[index], album: album.split("/")[1], artist: "", reports: 1, why: [why], state: "ok" };
    });
    return {
      reported: [...mine, ...examples]
        .filter(({ id }) => !state.verdicts[id] || state.verdicts[id] === "hidden")
        .map((review) => ({ ...review, at: review.at ?? new Date(Date.now() - 5 * 36e5).toISOString(), state: state.verdicts[review.id] ?? review.state, banned: state.banned.includes(review.handle) })),
      banned: state.banned,
      words: state.words,
      total: 1284,
      written: 342,
    };
  },
  admin_judge: ({ review, verdict }) => {
    const state = read();
    write({ ...state, verdicts: { ...state.verdicts, [review]: verdict } });
  },
  admin_ban: ({ handle, banned }) => {
    const state = read();
    write({ ...state, banned: banned ? [...new Set([...state.banned, handle])] : state.banned.filter((other) => other !== handle) });
  },
  admin_words: ({ words }) => write({ ...read(), words }),
};

export default async (name, values) => {
  await new Promise((resolve) => setTimeout(resolve, WAIT));
  return actions[name](values);
};
