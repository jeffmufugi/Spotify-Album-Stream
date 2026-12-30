import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { useAccount } from "./account";
import FlipNumber from "./FlipNumber";
import { compare, fetchInvite, findFriends, removeFriend } from "./friendList";
import ShareButton from "./ShareButton";
import Account from "./SignIn";
import { sameSize } from "./yourArtists";
import "./Friends.css";

const FACES = 6;
const MINUTE = 60 * 1000;
const listOf = (artists) => {
  const names = artists.slice(0, 3).map(({ name }) => name);
  return artists.length > 3 ? `${names.join(", ")} + ${artists.length - 3} more` : names.join(", ").replace(/, ([^,]*)$/, " and $1");
};

const Friend = ({ friend, followed, onRemove }) => {
  const [isSure, setSure] = useState(false);
  const { score, shared, others } = compare(followed, friend.artists);
  const faces = [...shared, ...others].filter(({ image }) => image).slice(0, FACES);
  return (
    <li className="fr-friend">
      <div className="fr-who">
        <p className="fr-score"><FlipNumber value={score} />%</p>
        <h3>{friend.name}</h3>
        <p className="fr-both">
          {friend.artists.length === 0 ? "Hasn't picked any artists yet" : shared.length > 0 ? `You both follow ${listOf(shared)}` : "No artists in common yet"}
        </p>
        <button type="button" className="fr-remove" onBlur={() => setSure(false)} onClick={() => (isSure ? onRemove(friend.id) : setSure(true))}>
          <span className="line">{isSure ? `tap again to remove ${friend.name}` : "remove"}</span>
        </button>
      </div>
      {faces.length > 0 && (
        <ul className="fr-faces" aria-label={`Artists ${friend.name} follows`}>
          {faces.map((artist) => (
            <li key={artist.id}>
              <Link to={`/artistinfo?id=${artist.id}`}>
                <img src={sameSize(artist.image)} alt="" width="320" height="320" loading="lazy" decoding="async" />
                <span>{artist.name}</span>
                {shared.includes(artist) && <small>both</small>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
};

// People who said yes to each other's link, and how close their artists are. It needs an account.
export default function Friends({ name, followed }) {
  const user = useAccount();
  const queries = useQueryClient();
  const [error, setError] = useState(null);
  const options = { enabled: Boolean(user), retry: 1 };
  const friends = useQuery({ queryKey: ["friends", user?.id], queryFn: findFriends, staleTime: MINUTE, refetchOnWindowFocus: true, ...options });
  const invite = useQuery({ queryKey: ["invite", user?.id], queryFn: () => fetchInvite(), ...options });

  const attempt = async (action, problem) => {
    setError(null);
    try {
      await action();
    } catch {
      setError(problem);
    }
  };
  const remove = (id) =>
    attempt(async () => {
      await removeFriend(id);
      queries.setQueryData(["friends", user.id], (before) => before?.filter((friend) => friend.id !== id));
      await queries.invalidateQueries({ queryKey: ["invite", user.id] }); // Removing someone ends the old link
    }, "Couldn't remove them. Try again in a moment.");
  const renew = () =>
    attempt(async () => queries.setQueryData(["invite", user.id], await fetchInvite(true)), "Couldn't make a new link. Try again in a moment.");

  const list = friends.data ?? [];
  const ranked = [...list].sort((a, b) => compare(followed, b.artists).score - compare(followed, a.artists).score);
  return (
    <section className="hp-section yo-taste fr">
      <div className="hp-heading">
        <h2 className="tour-title">Friends</h2>
        <div className="ap-links">
          {user && <ShareButton className="is-main" label="invite a friend" title={`${name || "A friend"} wants to see how your music matches`} url={invite.data} />}
          <Account label="sign in to add friends" isSignInOnly />
        </div>
      </div>
      {(!user || list.length === 0) && (
        <p className="yo-since">
          {friends.isError ? "Couldn't load your friends. Try again in a moment." : user && friends.isLoading ? "Loading…" : "Send your link. Once they say yes, you see each other's artists and how well you match."}
        </p>
      )}
      {error && <p className="yo-since" role="alert">{error}</p>}
      {user && ranked.length > 0 && <ul className="fr-list">{ranked.map((friend) => <Friend key={friend.id} friend={friend} followed={followed} onRemove={remove} />)}</ul>}
      {user && invite.data && (
        <p className="yo-tip">
          Friends see your name and the artists you follow, never your email or songs. Anyone with your link can add you.{" "}
          <button type="button" className="fr-renew" onClick={renew}><span className="line">Make a new link</span></button>
        </p>
      )}
    </section>
  );
}
