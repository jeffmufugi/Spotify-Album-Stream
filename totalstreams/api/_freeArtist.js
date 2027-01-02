import { getCache } from "@vercel/functions";
import charts from "../src/charts.json" with { type: "json" };
import { findByKey, findApple } from "./_artists.js";
import { decode, readList } from "./_daily.js";
import { ask as askOnce, freeAnswer as trendingAnswer, loose, matchSongs } from "./_freeAlbum.js";

// The same answers RapidAPI gives, as far as the site uses them, for when the month's lookups have run out. Names, dates
// and covers come from Apple Music, and Spotify's IDs and streams from Kworb. Artists Kworb doesn't list have no answer.
const DEADLINE = 9000;
const DAY = 24 * 60 * 60; // Seconds
const TOP_SONGS = 10;
const CLOSE = 0.1; // Kworb and Apple can spell a song or two too differently to match
const EDITIONS = 5;

const cached = async (key, ttl, run) => {
  const cache = getCache();
  const known = await cache.get(key).catch(() => null);
  if (known) return known;
  const value = await run();
  if (value) await cache.set(key, value, { ttl }).catch(() => {});
  return value;
};
const orNull = (run) => run.catch((error) => console.error(`free: ${error.message}`));
// Wikidata can take very long, and there's another way to find what it knows.
const soon = (run) => Promise.race([orNull(run), new Promise((resolve) => setTimeout(resolve, 2500))]);
const uri = (type, id) => `spotify:${type}:${id}`;

// One slow or lost request shouldn't lose the whole answer, so it's asked for once more.
const ask = (url, signal) =>
  askOnce(url, AbortSignal.any([signal, AbortSignal.timeout(3500)])).catch((error) => {
    if (signal.aborted || / answered 4\d\d$/.test(error.message)) throw error;
    return askOnce(url, signal);
  });
const askApple = async (path, params, signal) =>
  (await (await ask(`https://itunes.apple.com/${path}?${new URLSearchParams({ country: "US", ...params })}`, signal)).json()).results;
const kworb = async (page, signal) => (await ask(`https://kworb.net/spotify/${page}.html`, signal)).text();
const knownSongs = [charts.topSongs, charts.trendingSongs].flat();
const fetchRows = async (id, kind, signal) => {
  const rows = readList(await kworb(`artist/${id}_${kind}`, signal)).rows.map((row) => ({ ...row, name: decode(row.name) }));
  if (kind !== "songs") return rows;
  // It leaves out a few big ones, such as "Shallow".
  const missing = knownSongs.filter((song) => song.artistId === id && !rows.some((row) => row.id === song.id || loose(row.name) === loose(song.name)));
  return [...rows, ...missing.map((song) => ({ id: song.id, name: song.name, total: song.streams, daily: 0 }))];
};

// An artist's name and photo, or an album's name and cover, from Spotify's link previews.
const fetchLook = async (type, id, signal) => {
  const { title, thumbnail_url: image } = await (await ask(`https://open.spotify.com/oembed?url=https://open.spotify.com/${type}/${id}`, signal)).json();
  const photo = image?.split("/").pop().replace(/^ab67616100005174/, "ab6761610000e5eb");
  return { name: title, image: photo && `https://i.scdn.co/image/${photo}` };
};

// The 5,000 artists with the most monthly listeners, in order: [id, name, listeners].
const LISTENERS = /artist\/(\w{22})_songs\.html">([^<]*)<\/a><\/div><\/td><td>([\d,]+)</g;
export const readListeners = (html) => [...html.matchAll(LISTENERS)].map(([, id, name, count]) => [id, decode(name), Number(count.replaceAll(",", ""))]);
const fetchListeners = (signal) =>
  cached("free-listeners", DAY, async () => (await Promise.all(["listeners", "listeners2"].map((page) => kworb(page, signal)))).flatMap(readListeners));

const plainTitle = (name) => name.replace(/ - (Single|EP)$/, "");
const withoutEdition = (name) => plainTitle(name).replace(/\(.*?\)|\[.*?\]/g, "").trim() || name;
// An album's row on its artist's list: the very same name, or else its most streamed edition.
export const findRow = (rows, name) =>
  rows.find((row) => loose(plainTitle(row.name)) === loose(plainTitle(name))) ??
  rows.filter((row) => loose(withoutEdition(row.name)) === loose(withoutEdition(name))).sort((a, b) => b.total - a.total)[0];

const typeOf = ({ collectionName, trackCount }) => (/ - Single$/.test(collectionName) ? "SINGLE" : / - EP$/.test(collectionName) ? "EP" : trackCount < 4 ? "SINGLE" : "ALBUM");
const artOf = (url) => url?.replace(/\/\d+x\d+bb\./, "/600x600bb.");

// An artist's albums that are on both services, the newest first, with every edition's ID at Apple.
export const joinAlbums = (rows, listed) => {
  const albums = new Map();
  for (const item of listed) {
    if (!item.collectionName || !item.releaseDate) continue;
    const row = findRow(rows, item.collectionName);
    if (!row) continue;
    const isSame = loose(plainTitle(row.name)) === loose(plainTitle(item.collectionName));
    const known = albums.get(row.id);
    const apple = [...(known?.apple ?? []), item.collectionId];
    if (known && (known.isSame || !isSame)) albums.set(row.id, { ...known, apple });
    else {
      const { id, name, total } = row;
      albums.set(id, { id, name, total, image: artOf(item.artworkUrl100), date: item.releaseDate, type: typeOf(item), isSame, apple: isSame ? [item.collectionId, ...(known?.apple ?? [])] : apple });
    }
  }
  return [...albums.values()].sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
};

// Everything about an artist that the answers are made from.
const fetchArtist = (id, signal) =>
  cached(`free-artist-${id}`, DAY / 4, async () => {
    const [look, albumRows, songRows, listeners, known] = await Promise.all([
      fetchLook("artist", id, signal),
      fetchRows(id, "albums", signal),
      fetchRows(id, "songs", signal),
      fetchListeners(signal).catch(() => []),
      soon(findApple(id)),
    ]);
    const apple = known?.[0] ?? (await askApple("search", { term: look.name, entity: "musicArtist", limit: "5" }, signal)).find(({ artistName }) => loose(artistName) === loose(look.name))?.artistId;
    if (!apple) throw new Error(`${look.name} isn't on Apple Music`);
    const [listed, songs] = await Promise.all(["album", "song"].map((entity) => askApple("lookup", { id: apple, entity, limit: "200" }, signal)));
    const albums = joinAlbums(albumRows, listed);
    const place = listeners.findIndex(([other]) => other === id);

    // Their most played songs right now, each with the album it's on.
    const tracks = [...songRows]
      .sort((a, b) => b.daily - a.daily)
      .slice(0, TOP_SONGS * 3)
      .flatMap((row) => {
        const on = songs.filter(({ trackName }) => trackName && loose(trackName) === loose(row.name)).map(({ collectionName }) => findRow(albumRows, collectionName)).filter(Boolean);
        const album = albums.find(({ id: other }) => on.some((found) => found.id === other));
        const single = songs.find(({ trackName }) => trackName && loose(trackName) === loose(row.name)); // Kworb leaves out most singles' own pages
        return album || single ? [{ id: row.id, name: row.name, total: row.total, album: album?.id, image: album?.image ?? artOf(single.artworkUrl100) }] : [];
      })
      .slice(0, TOP_SONGS);
    // Kworb leaves out some singles, so the newest release is only known when it's one of the albums.
    const newest = listed.filter(({ releaseDate }) => Date.parse(releaseDate) <= Date.now()).sort((a, b) => Date.parse(b.releaseDate) - Date.parse(a.releaseDate))[0];
    const latest = albums.find(({ apple }) => apple.includes(newest?.collectionId))?.id;
    return { id, ...look, latest, listeners: listeners[place]?.[2] ?? 0, rank: place + 1, albums, tracks };
  });

const toArtists = ({ id, name }) => ({ items: [{ uri: uri("artist", id), profile: { name } }] });
const toCover = (url) => ({ sources: url ? [{ url, width: 600, height: 600 }] : [] });
const toRelease = ({ id, name, type, image, date }) => ({
  id,
  name,
  type,
  coverArt: toCover(image),
  date: { isoString: date, year: Number(date.slice(0, 4)), month: Number(date.slice(5, 7)), day: Number(date.slice(8, 10)), precision: "DAY" },
});
const toReleases = (albums) => ({ totalCount: albums.length, items: albums.map((album) => ({ releases: { items: [toRelease(album)] } })) });

const answerArtist = async (id, signal) => {
  const artist = await fetchArtist(id, signal);
  const whole = artist.albums.filter(({ type }) => type === "ALBUM");
  const singles = artist.albums.filter(({ type }) => type !== "ALBUM");
  const latest = artist.albums.find(({ id: other }) => other === artist.latest);
  return {
    data: {
      artist: {
        id,
        profile: { name: artist.name },
        stats: { monthlyListeners: artist.listeners, worldRank: artist.rank },
        visuals: { avatarImage: toCover(artist.image) },
        discography: {
          latest: latest ? toRelease(latest) : null,
          albums: toReleases(whole),
          singles: toReleases(singles.slice(0, 10)),
          popularReleases: toReleases([...whole].sort((a, b) => b.total - a.total).slice(0, 20)),
          topTracks: {
            items: artist.tracks.map(({ id: song, name, total, album, image }) => ({ uid: song, track: { id: song, name, playcount: String(total), album: { uri: album && uri("album", album), coverArt: toCover(image) } } })),
          },
        },
      },
    },
  };
};

const knownAlbums = new Map([charts.streamedAlbums, charts.topAlbums, charts.newReleases, charts.moreAlbums ?? [], charts.trending].flat().map(({ albumId, artistId }) => [albumId, artistId]));

// The Spotify IDs of Apple's artists: by name from the most listened to, or else from Wikidata.
const findIds = async (items, signal) => {
  const ids = {};
  const byName = new Map();
  for (const [id, name] of await fetchListeners(signal).catch(() => [])) if (!byName.has(loose(name))) byName.set(loose(name), id);
  const wikidata = (await soon(findByKey("P2850", [...new Set(items.map(({ artistId }) => String(artistId)))]))) ?? {};
  for (const { artistId, artistName } of items) ids[artistId] = wikidata[artistId]?.id ?? byName.get(loose(artistName));
  return ids;
};

// Whose album it is. Spotify's link previews only give its name, so it's looked for on the lists of artists with one of that name.
const findOwner = (id, signal) =>
  cached(`free-owner-${id}`, 60 * DAY, async () => {
    if (knownAlbums.get(id)) return knownAlbums.get(id);
    const { name } = await fetchLook("album", id, signal);
    const found = await askApple("search", { term: withoutEdition(name), entity: "album", limit: "50" }, signal);
    const named = found.filter(({ artistId, collectionName }) => artistId && loose(withoutEdition(collectionName)) === loose(withoutEdition(name)));
    const ids = await findIds(named, signal);
    const owners = [...new Set(named.map(({ artistId }) => ids[artistId]).filter(Boolean))].slice(0, 6);
    const lists = await Promise.all(owners.map((owner) => fetchRows(owner, "albums", signal).catch(() => [])));
    return owners.find((_, index) => lists[index].some((row) => row.id === id)) ?? null;
  });

const findAlbum = async (id, signal, by) => {
  const owner = by ?? (await findOwner(id, signal));
  if (!owner) return null;
  const artist = await fetchArtist(owner, signal);
  const album = artist.albums.find((other) => other.id === id);
  return album ? { artist, album } : null;
};

const answerAlbum = async (id, signal) => {
  const found = await findAlbum(id, signal);
  if (!found) return null;
  const { artist, album } = found;
  const [listed, rows] = await Promise.all([askApple("lookup", { id: album.apple.slice(0, EDITIONS).join(), entity: "song", limit: "200" }, signal), fetchRows(artist.id, "songs", signal)]);
  // The edition whose songs add up to the album's own total
  const editions = album.apple
    .map((edition) => {
      const songs = listed.filter(({ collectionId, kind }) => collectionId === edition && kind === "song").map(({ trackName, trackTimeMillis }) => ({ name: trackName, ms: trackTimeMillis ?? 0 }));
      const matched = matchSongs(songs, rows);
      return { songs: matched, off: Math.abs(matched.reduce((sum, { streams }) => sum + streams, 0) - album.total) / album.total };
    })
    .sort((a, b) => a.off - b.off);
  if (!(editions[0]?.off <= CLOSE)) throw new Error(`Album ${id}: songs are ${Math.round((editions[0]?.off ?? 1) * 100)}% off its total`);
  const items = editions[0].songs.map(({ id: song, name, streams, ms }, index) => ({
    uid: `${song}-${index}`,
    track: { uri: uri("track", song), name, playcount: String(streams), duration: { totalMilliseconds: ms }, artists: toArtists(artist) },
  }));
  return { data: { album: { tracks: { totalCount: items.length, items } } } };
};

const answerMeta = async (id, signal) => {
  const found = await findAlbum(id, signal);
  if (!found) return null;
  const { artist, album } = found;
  const popular = artist.albums.filter(({ type }) => type === "ALBUM").sort((a, b) => b.total - a.total).slice(0, 10);
  return { data: { album: { ...toRelease(album), artists: toArtists(artist), moreAlbumsByArtist: { items: [{ discography: { popularReleases: toReleases(popular) } }] } } } };
};

// Artists whose names fit the search, the closest and then the most listened to first. "sza sos" fits SZA.
export const fitting = (listeners, query) => {
  const wanted = loose(query);
  const words = ` ${query.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase()} `;
  const fit = (name) => {
    const plain = loose(name);
    if (plain === wanted) return 0;
    if (plain.startsWith(wanted)) return 1;
    const spaced = ` ${name.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase()}`;
    if (plain.length > 2 && words.startsWith(`${spaced} `)) return 2;
    return spaced.includes(words.trimEnd()) ? 3 : null;
  };
  return listeners
    .map(([id, name], place) => ({ id, name, fit: fit(name), place }))
    .filter((artist) => artist.fit !== null)
    .sort((a, b) => a.fit - b.fit || a.place - b.place);
};

// What comes after the artist's name in "radiohead creep", on that artist's own lists. Apple's search leaves out explicit ones.
export const named = (rows, rest) => {
  const wanted = loose(rest);
  return rows
    .filter(({ name }) => loose(plainTitle(name)).startsWith(wanted))
    .sort((a, b) => (loose(plainTitle(b.name)) === wanted) - (loose(plainTitle(a.name)) === wanted) || b.total - a.total)
    .slice(0, 4);
};

const answerSearch = async (q, signal) => {
  const query = q.trim().toLowerCase();
  const [listeners, artists, albums, songs] = await Promise.all([
    fetchListeners(signal).catch(() => []),
    ...["musicArtist", "album", "song"].map((entity) => orNull(askApple("search", { term: query, entity, limit: entity === "musicArtist" ? "8" : "30" }, signal))),
  ]);
  if (!artists && !albums && !songs) throw new Error("Apple didn't answer the search");
  const ids = await findIds([...(artists ?? []), ...(albums ?? []), ...(songs ?? [])].filter(({ artistId }) => artistId), signal);

  // The albums and songs are looked for on the lists of the first few artists they're by.
  const [lead] = fitting(listeners, query).filter(({ fit, name }) => fit === 2 && query.length > name.length + 2);
  const rest = lead && query.slice(lead.name.length).trim();
  const owners = [...new Set([lead?.id, ...[...(songs ?? []).slice(0, 12), ...(albums ?? []), ...(songs ?? [])].map((item) => ids[item.artistId])].filter(Boolean))].slice(0, 7);
  const lists = Object.fromEntries(
    await Promise.all(owners.map(async (id) => [id, await Promise.all(["albums", "songs"].map((kind) => fetchRows(id, kind, signal).catch(() => [])))]))
  );
  const nameOf = new Map(listeners.map(([id, name]) => [id, name]));
  const by = (item) => ({ id: ids[item.artistId], name: nameOf.get(ids[item.artistId]) ?? item.artistName });
  const isIt = ({ name }) => loose(plainTitle(name)) === loose(query);
  const once = (list) => list.filter((item, index) => list.findIndex(({ id }) => id === item.id) === index).slice(0, 20);
  // Apple also gives some that only have a little to do with the search. Those are left out, unless there's nothing else.
  const words = query.split(/\s+/).map(loose);
  const isAbout = ({ artistName, collectionName = "", trackName = "" }) => words.every((word) => loose(`${artistName}${collectionName}${trackName}`).includes(word));
  const about = (items) => (items?.some(isAbout) ? items.filter(isAbout) : items ?? []);
  const theirs = lead && { id: lead.id, name: lead.name };
  const own = async (kind, type) =>
    rest ? Promise.all(named(lists[lead.id][kind], rest).map(async (row) => ({ ...row, artist: theirs, streams: row.total, isIt: loose(plainTitle(row.name)) === loose(rest), image: (await orNull(fetchLook(type, row.id, signal)))?.image }))) : [];
  const [ownAlbums, ownSongs] = await Promise.all([own(0, "album"), own(1, "track")]);
  const foundAlbums = once(
    about(albums).flatMap((item) => {
      const row = findRow(lists[ids[item.artistId]]?.[0] ?? [], item.collectionName);
      return row ? [{ id: row.id, name: row.name, artist: by(item), date: item.releaseDate, image: artOf(item.artworkUrl100) }] : [];
    }).concat(ownAlbums)
  );
  const foundSongs = once(
    about(songs).flatMap((item) => {
      const [albumRows, songRows] = lists[ids[item.artistId]] ?? [[], []];
      const album = item.collectionName && findRow(albumRows, item.collectionName);
      const row = songRows.find(({ name }) => loose(name) === loose(item.trackName ?? ""));
      return row ? [{ id: row.id, name: row.name, streams: row.total, isIt: isIt(row), artist: by(item), album: album?.id, image: artOf(item.artworkUrl100) }] : [];
    }).concat(ownSongs)
  ).sort((a, b) => b.isIt - a.isIt || (a.isIt ? b.streams - a.streams : 0)); // Songs with that very name first, the most streamed one on top
  const smaller = (artists ?? []).filter(({ artistId }) => ids[artistId] && !nameOf.has(ids[artistId])).map(({ artistId, artistName }) => ({ id: ids[artistId], name: artistName, fit: loose(artistName) === loose(query) ? 0 : 4 }));
  const fits = once([...fitting(listeners, query).slice(0, 10), ...smaller].sort((a, b) => a.fit - b.fit));
  const foundArtists = fits.length > 0 ? fits : once(foundSongs.slice(0, 5).map(({ artist }) => artist)); // Whose songs those are
  const looks = await Promise.all(foundArtists.map(({ id }) => fetchLook("artist", id, signal).catch(() => null)));

  const best =
    foundArtists[0] && isIt(foundArtists[0]) ? uri("artist", foundArtists[0].id)
    : foundSongs[0] && isIt(foundSongs[0]) ? uri("track", foundSongs[0].id)
    : foundAlbums[0] && isIt(foundAlbums[0]) ? uri("album", foundAlbums[0].id)
    : foundArtists[0]?.fit <= 1 ? uri("artist", foundArtists[0].id)
    : foundSongs[0] ? uri("track", foundSongs[0].id)
    : foundAlbums[0] ? uri("album", foundAlbums[0].id)
    : null;
  return {
    topResults: { items: best ? [{ data: { uri: best } }] : [] },
    artists: { items: foundArtists.map(({ id, name }, index) => ({ data: { uri: uri("artist", id), profile: { name }, visuals: { avatarImage: toCover(looks[index]?.image) } } })) },
    albums: { items: foundAlbums.map(({ id, name, artist, date, image }) => ({ data: { uri: uri("album", id), name, artists: toArtists(artist), date: { year: Number(date?.slice(0, 4)) || undefined }, coverArt: toCover(image) } })) },
    tracks: { items: foundSongs.map(({ id, name, streams, artist, album, image }) => ({ data: { id, name, playcount: String(streams), artists: toArtists(artist), albumOfTrack: { id: album, coverArt: toCover(image) } } })) },
  };
};

export const freeAnswer = async (route, value) => {
  const signal = AbortSignal.timeout(DEADLINE);
  const trending = await orNull(trendingAnswer(route, value));
  if (trending) return trending;
  if (route === "artistoverview") return answerArtist(value, signal);
  if (route === "artistalbums") return { data: { artist: { discography: { albums: (await answerArtist(value, signal)).data.artist.discography.albums } } } };
  if (route === "album") return answerAlbum(value, signal);
  if (route === "albummeta") return answerMeta(value, signal);
  return route === "search" ? answerSearch(value, signal) : null;
};
