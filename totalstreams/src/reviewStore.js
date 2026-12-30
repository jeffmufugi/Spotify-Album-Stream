import { plain } from "./appleMusic";
import { callDatabase, readDatabase } from "./account";

// Album ratings and reviews (see supabase/reviews.sql). They stay off the live site until that has been run
// and this says true. Until then, this computer shows made-up ones that never leave the browser.
const IS_READY = true;
export const isSample = import.meta.env.DEV && !IS_READY;
export const hasReviews = IS_READY || isSample;

export const LONGEST_REVIEW = 600;
export const FEWEST_FOR_SCORE = 5;
export const HANDLE = /^[a-z0-9_]{3,20}$/;
export const REASONS = { hate: "Hateful", spam: "Spam", other: "Something else" };

// Every edition of an album shares its ratings: "FRESH (Deluxe)" and "FRESH" are one. New recordings, such as
// "(Taylor's Version)", are their own.
const EDITION = /\s*[([][^)\]]*\b(deluxe|expanded|edition|remaster(ed)?|bonus|anniversary|reissue|explicit|clean)\b[^)\]]*[)\]]|\s+-\s+(deluxe|expanded|remaster(ed)?)\b.*$/gi;
export const keyOf = ({ name, artistId }) => {
  const title = name.replace(EDITION, "").trim() || name;
  return `${artistId}/${(plain(title) || title.toLowerCase()).slice(0, 120)}`; // Some titles are only a sign, such as "÷"
};

const run = async (call, name, values) => (import.meta.env.DEV && isSample ? (await import("./reviewsSample")).default(name, values) : call(name, values));
const infoOf = ({ albumId, name, artist, artistId, image }) => ({ albumId, name, artist, artistId, image });

export const fetchReviews = (album, before = null) => run(readDatabase, "see_reviews", { album: keyOf(album), before });
export const saveReview = (album, stars, words) => run(callDatabase, "save_review", { album: keyOf(album), info: infoOf(album), stars, words });
export const removeReview = (album) => run(callDatabase, "remove_review", { album: keyOf(album) });
export const claimHandle = (wanted) => run(callDatabase, "claim_handle", { wanted });
export const reportReview = (review, why) => run(callDatabase, "report_review", { review, why });

// For the admin page.
export const fetchModeration = () => run(callDatabase, "admin_reviews", {});
export const judgeReview = (review, verdict) => run(callDatabase, "admin_judge", { review, verdict });
export const banMember = (handle, banned) => run(callDatabase, "admin_ban", { handle, banned });
export const setBlockedWords = (words) => run(callDatabase, "admin_words", { words });

// The database explains its own refusals in plain words. Anything else is a problem on the way there.
export const explain = (error) => (error?.code === "P0001" ? error.message : "Couldn't connect. Try again in a moment.");
