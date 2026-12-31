import { matcher, simple } from "./words.js";

// Works out which song or album a headline is about.
const DAY = 24 * 60 * 60 * 1000;
const RELEASED = /\b(drops?|dropped|releases?|released|shares?|shared|unveils?|debuts?|premieres?|returns? with|is out|out now|surprise)\b/;
const NOT_YET = /\b(teases?|teased|announces?|announced|upcoming|will|plans?|to (drop|release|share)|delays?|delayed|unreleased album)\b/;
const MUSIC = /\b(songs?|singles?|tracks?|albums?|mixtapes?|eps?|tapes?|projects?|music|freestyles?|remix|videos?)\b/;
const SONG = /\b(songs?|singles?|tracks?|freestyles?|remix|videos?|verses?)\b/;
const ALBUM = /\b(albums?|mixtapes?|eps?|tapes?|projects?|lps?)\b/;
// Who a headline starts with, when they aren't in any list: "Solange Celebrates…".
const LEAD = /^((?:[A-Z0-9][\w$.'’-]*|and|the|&)(?: (?:[A-Z0-9][\w$.'’-]*|and|the|&)){0,3}?) (?:Surprise |Finally |Officially )?(?:Drops?|Releases?|Shares?|Unveils?|Debuts?|Premieres?|Returns?|Celebrates?|Performs?|Explains?|Reveals?|Talks?|Reflects?|Reunites?|Teams?|Joins?|Taps?|Recruits?|Previews?|Reissues?|Breaks?|Scores?|Earns?)\b/;
const QUOTE = /[‘’“”"]|(^|\s)'/;
const LIVE = /[([](live|mixed|dj mix|sped up|slowed|acoustic|instrumental|karaoke)\b|\bdj mix\b|\(.* mix\)/i; // Not the original

const clean = (text) => simple(text).replace(/[“”]/g, '"');
const escaped = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// What a headline would call it: no edition, guests, or "Mixtape" at the end.
const namesOf = (name) => {
  const short = clean(name).replace(/\s*[([].*?[)\]]/g, "").replace(/ - (single|ep)$/, "").trim();
  const shorter = short.replace(/ (mixtape|album|ep|deluxe)$/, "");
  return [...new Set([short, shorter])].filter(Boolean);
};

// The artists a headline names, the first one first: [{ id, name }]. `known` is similar.json's artists,
// { id: [name, image] }. `about` has others the news function found, and `more` other names to know, without an ID.
const matchers = new WeakMap();
export const artistsIn = ({ title, about }, known, more = []) => {
  if (!matchers.has(known)) {
    const ids = new Map(Object.entries(known).map(([id, [name]]) => [simple(name), { id, name }]));
    matchers.set(known, { ids, find: matcher([...ids.keys()]) });
  }
  const { ids, find } = matchers.get(known);
  const text = simple(title);
  const names = new Set([...find(title), ...(about ?? []), ...(more.length > 0 ? matcher(more)(title) : [])]);
  const [, lead] = names.size === 0 ? title.match(LEAD) ?? [] : [];
  if (lead) names.add(simple(lead));
  return [...names]
    .map((name) => ({ at: text.indexOf(name), size: name.length, artist: ids.get(name) ?? { name: title.normalize("NFC").substr(text.indexOf(name), name.length) } }))
    .filter(({ at }) => at >= 0)
    .sort((a, b) => a.at - b.at || b.size - a.size)
    .map(({ artist }) => artist);
};

// Whether it says something came out, rather than being on its way.
export const isRelease = ({ title }) => RELEASED.test(clean(title)) && MUSIC.test(clean(title)) && !NOT_YET.test(clean(title));
export const isQuoting = ({ title }) => QUOTE.test(title.replace(/(\w)[’'](?=\w|\s|$)/g, "$1")); // Not just an apostrophe
// Whether it's worth looking anything up for.
export const mayName = (story) => !story.isSerious && (isQuoting(story) || isRelease(story));

const isQuoted = (name, text) => new RegExp(`['"]${escaped(name)}[,.!?]?['"]`).test(text);
const isSaid = (name, text) => new RegExp(`(?<![a-z0-9])${escaped(name)}(?![a-z0-9])`).test(text);

// Whether a match is what the headline is about, so looking further won't help.
export const isSure = (story, found) => Boolean(found) && (Boolean(found.song) || !SONG.test(clean(story.title)) || ALBUM.test(clean(story.title)));

// The best match among an artist's `songs` ({ name }) and `releases` ({ name, type, at }), as { song } or { release },
// or null when it can't tell.
export const pickMusic = (story, { artists, songs, releases }) => {
  const title = clean(story.title);
  const body = clean(story.description ?? "");
  const published = new Date(story.published);
  const taken = new Set(artists.map(({ name }) => clean(name)));
  const age = ({ at }) => (published - new Date(at)) / DAY;

  const score = (item, isSong) => {
    if (LIVE.test(item.name) || LIVE.test(item.album ?? "")) return 0;
    const best = Math.max(
      0,
      ...namesOf(item.name).map((name) => {
        if (taken.has(name)) return 0;
        if (isQuoted(name, title)) return 6;
        // Without quotes, plain words like "years" mean nothing, unless it just came out.
        const isNew = !isSong && isRelease(story) && Math.abs(age(item)) < 30;
        if (isSaid(name, title) && (name.length > 4 && isNew)) return 5;
        return isQuoted(name, body) ? 2 : 0;
      })
    );
    if (best === 0) return 0;
    const isAlbum = !isSong && item.type !== "Single";
    return best + (SONG.test(title) && isSong ? 1.5 : 0) + (ALBUM.test(title) && isAlbum ? 2 : 0) + (isAlbum ? 0.5 : isSong ? 0.2 : 0);
  };
  const [first] = [
    ...songs.map((song) => ({ song, score: score(song, true) })),
    ...releases.map((release) => ({ release, score: score(release, false) })),
  ]
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score);
  if (first) return first.song ? { song: first.song } : { release: first.release };

  // It came out but isn't named: what the artist put out that week. An older one would be wrong, so nothing then.
  if (!isRelease(story)) return null;
  const [newest] = releases
    .filter((release) => !LIVE.test(release.name) && age(release) > -2 && age(release) < 8)
    .sort((a, b) => new Date(b.at) - new Date(a.at));
  return newest ? { release: newest } : null;
};
