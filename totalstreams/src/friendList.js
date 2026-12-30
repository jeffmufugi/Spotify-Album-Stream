import { callDatabase } from "./account";

// Friends (see supabase/friends.sql). They see each other's name and the artists they follow.
const PHOTO = "https://i.scdn.co/image/";
const isId = (id) => typeof id === "string" && /^[A-Za-z0-9]{22}$/.test(id);
const nameOf = (name) => (typeof name === "string" && name.trim().slice(0, 24)) || "A friend";
export const isInvite = (code) => /^[0-9a-f]{32}$/.test(code);

// What friends saved came from their browser, so only what looks right is let through.
const toFriend = ({ id, name, artists }) => ({
  id,
  name: nameOf(name),
  artists: [
    ...new Map(
      (Array.isArray(artists) ? artists : [])
        .filter((artist) => isId(artist?.id) && typeof artist.name === "string" && artist.name.trim())
        .map((artist) => [artist.id, { id: artist.id, name: artist.name, image: artist.image?.startsWith(PHOTO) ? artist.image : undefined }])
    ).values(),
  ],
});

export const findFriends = async () => (await callDatabase("my_friends")).map(toFriend);
export const fetchInvite = async (renew = false) => `${window.location.origin}/friend#${await callDatabase("my_invite", { renew })}`;
export const findInviter = async (code) => {
  const name = await callDatabase("see_invite", { invite: code });
  return name === null ? null : nameOf(name);
};
export const acceptInvite = (code) => callDatabase("accept_invite", { invite: code });
export const removeFriend = (id) => callDatabase("remove_friend", { friend: id });

// How close two people's artists are, from 0 to 100, however many each follows. The square root spreads
// the scores out, as even close friends share a small part. The artists they share come first.
export const compare = (mine, theirs) => {
  const ids = new Set(mine.map(({ id }) => id));
  const shared = theirs.filter(({ id }) => ids.has(id));
  const score = shared.length === 0 ? 0 : Math.round(100 * Math.sqrt(shared.length / Math.sqrt(ids.size * theirs.length)));
  return { score, shared, others: theirs.filter(({ id }) => !ids.has(id)) };
};
