import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAccount } from "./account";
import { acceptInvite, findInviter, isInvite } from "./friendList";
import MenuBar from "./Menu";
import Account from "./SignIn";
import usePageTitle from "./usePageTitle";
import "./AlbumPage.css";
import "./Home.css";
import "./You.css";
import "./Friends.css";

const PROBLEMS = {
  "This is your own link": "This is your own link. Send it to a friend.",
  "This link does not work": "This link doesn't work anymore. Ask your friend for a new one.",
  "Too many friends": "One of you already has 100 friends, which is the most.",
};

// Opened from a friend's invite link. The code is after the #, which browsers don't send with the page.
export default function FriendPage() {
  usePageTitle("Friend invite");
  const code = useLocation().hash.slice(1);
  const user = useAccount();
  const navigate = useNavigate();
  const queries = useQueryClient();
  const [isBusy, setBusy] = useState(false);
  const [problem, setProblem] = useState(null);
  const inviter = useQuery({ queryKey: ["inviter", code], queryFn: () => findInviter(code), enabled: isInvite(code), retry: 1 });
  const name = inviter.data;

  const accept = async () => {
    setBusy(true);
    setProblem(null);
    try {
      await acceptInvite(code);
      await queries.invalidateQueries({ queryKey: ["friends"] });
      navigate("/you", { state: { to: "friends" } });
    } catch (error) {
      setProblem(PROBLEMS[error.message] ?? "Couldn't add them. Try again in a moment.");
      setBusy(false);
    }
  };

  return (
    <div className="ap hp yo">
      <div className="ap-glow fr-glow" />
      <main className="fr-invite">
        {name ? (
          <>
            <p className="ap-kind"><span className="txtx1 is-plain">Friend invite</span></p>
            <h1 className="ap-title">{name} wants to see how you match</h1>
            <p>You&apos;ll see each other&apos;s name and the artists you follow. Not your email, songs or playlists. Either of you can end it any time.</p>
            {user && <button type="button" className="ac-open is-filled" disabled={isBusy} onClick={accept}>{isBusy ? "one moment…" : `add ${name}`}</button>}
            <Account label="sign in to add them" isSignInOnly />
            {problem && <p role="alert">{problem}</p>}
          </>
        ) : inviter.isLoading ? (
          <p role="status">Loading…</p>
        ) : (
          <>
            <h1 className="ap-title">{inviter.isError ? "Couldn't open this invite" : "This link doesn't work"}</h1>
            <p role="alert">{inviter.isError ? "Check your connection, then try again." : "It may be cut off or replaced. Ask your friend for a new one."}</p>
            <Link to="/you" className="line">Go to your page</Link>
          </>
        )}
      </main>
      <MenuBar />
    </div>
  );
}
