import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { CODE_LENGTH, deleteAccount, enterCode, sendCode, signOut, useAccount } from "./account";
import { addCaptcha, hasCaptcha } from "./captcha";
import { LONGEST_NAME, setName, useProfile } from "./profile";
import "./SignIn.css";

const AGAIN = 60; // Seconds between codes
const explain = (error, step) => {
  if (error.message === "Not connected") return "Sign-in isn't connected yet.";
  if (error.message === "Captcha failed" || error.code === "captcha_failed") return "Couldn't check that you're a person. Try again, or reload the page.";
  if (error.status === 429) return "Too many tries. Wait a minute, then try again.";
  if (error.status >= 400 && error.status < 500) return step === "code" ? "That code is wrong or has run out." : "Check that email and try again.";
  return "Couldn't connect. Try again in a moment.";
};

// An email, the code sent to it, then a name if they don't have one yet.
const SignInForm = ({ title = "Sign in", why = "Your artists, songs and playlists stay with you on every device. New here or coming back, we just email you a code. No password.", onEnter = () => {}, onDone }) => {
  const { name } = useProfile();
  const [step, setStep] = useState("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [alias, setAlias] = useState(name);
  const [isBusy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [wait, setWait] = useState(0);
  const captchaBox = useRef(null);
  const captcha = useRef(null);
  useEffect(() => {
    if (!hasCaptcha) return;
    captcha.current = addCaptcha(captchaBox.current);
    return () => captcha.current.remove();
  }, []);
  useEffect(() => {
    if (wait === 0) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const attempt = async (action) => {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (problem) {
      setError(explain(problem, step));
      setCode("");
    }
    setBusy(false);
  };
  const send = () =>
    attempt(async () => {
      await sendCode(email.trim(), await captcha.current?.take());
      setStep("code");
      setCode("");
      setWait(AGAIN);
    });
  const enter = (typed) =>
    attempt(async () => {
      const needsName = await enterCode(email.trim(), typed);
      onEnter();
      if (needsName) setStep("name");
      else onDone();
    });
  const submit = (event) => {
    event.preventDefault();
    if (isBusy) return;
    if (step === "email") send();
    if (step === "code") enter(code);
    if (step === "name" && alias.trim()) {
      setName(alias.trim());
      onDone();
    }
  };

  return (
    <form className="ac-form" onSubmit={submit}>
      {step === "email" && (
        <>
          <h2>{title}</h2>
          <p>{why}</p>
          <input key="email" type="email" name="email" autoComplete="email" aria-label="Your email" placeholder="you@email.com" required autoFocus value={email} onChange={(event) => setEmail(event.target.value)} />
        </>
      )}
      {step === "code" && (
        <>
          <h2>Check your email</h2>
          <p>We sent a {CODE_LENGTH}-digit code to <strong>{email.trim()}</strong>.</p>
          <input
            key="code"
            className="ac-code"
            inputMode="numeric"
            autoComplete="one-time-code"
            aria-label="Your code"
            placeholder={"0".repeat(CODE_LENGTH)}
            autoFocus
            value={code}
            onChange={(event) => {
              const typed = event.target.value.replace(/\D/g, "").slice(0, CODE_LENGTH);
              setCode(typed);
              setError(null);
              if (typed.length === CODE_LENGTH && !isBusy) enter(typed);
            }}
          />
        </>
      )}
      {step === "name" && (
        <>
          <h2>What&apos;s your name?</h2>
          <p>Or any alias. It goes at the top of your page.</p>
          <input key="name" name="nickname" autoComplete="nickname" aria-label="Your name" placeholder="Your name" maxLength={LONGEST_NAME} spellCheck={false} required autoFocus value={alias} onChange={(event) => setAlias(event.target.value)} />
        </>
      )}
      {hasCaptcha && <div ref={captchaBox} className="ac-captcha" hidden={step === "name"} />}
      <p className="ac-error" role="alert">{error}</p>
      <div className="ac-buttons">
        <button type="submit" className="is-main" disabled={isBusy || (step === "code" && code.length < CODE_LENGTH)}>
          {isBusy ? "one moment…" : { email: "send my code", code: "sign in", name: "that's me" }[step]}
        </button>
        {step === "code" && (
          <>
            <button type="button" disabled={wait > 0 || isBusy} onClick={send}>{wait > 0 ? `new code in ${wait}` : "send a new code"}</button>
            <button type="button" disabled={isBusy} onClick={() => { setStep("email"); setError(null); }}>change email</button>
          </>
        )}
      </div>
      {step === "email" && <p className="ac-small">Your email is only for signing in. Other people on the site never see it. <Link to="/privacy">Privacy</Link></p>}
      {step === "email" && <p className="ac-small">By signing in, you say you&apos;re 13 or older and agree to the <Link to="/terms">Terms</Link>.</p>}
    </form>
  );
};

// Changes the name at the top of their page. It saves to the account by itself, like everything else.
const NameField = () => {
  const { name } = useProfile();
  const [draft, setDraft] = useState(name);
  const [isSaved, setSaved] = useState(false);
  const next = draft.trim();
  const isChanged = next !== name.trim();
  const save = (event) => {
    event.preventDefault();
    if (!next || !isChanged) return;
    setName(next);
    setDraft(next);
    setSaved(true);
  };
  return (
    <form className="ac-name" onSubmit={save}>
      <label htmlFor="account-name">Your name</label>
      <div>
        <input
          id="account-name"
          name="nickname"
          autoComplete="nickname"
          enterKeyHint="done"
          placeholder="Name or alias"
          maxLength={LONGEST_NAME}
          spellCheck={false}
          value={draft}
          onChange={(event) => {
            setDraft(event.target.value);
            setSaved(false);
          }}
        />
        <button type="submit" disabled={!next || !isChanged}>{isSaved && !isChanged ? "saved" : "save"}</button>
      </div>
    </form>
  );
};

const Manage = ({ email, onDone }) => {
  const [isBusy, setBusy] = useState(false);
  const [isSure, setSure] = useState(false);
  const [error, setError] = useState(null);
  const attempt = async (action, problem) => {
    setBusy(true);
    setError(null);
    try {
      await action();
      onDone();
    } catch {
      setError(problem);
      setBusy(false);
    }
  };
  return (
    <div className="ac-form">
      <h2>Your account</h2>
      <NameField />
      <p>Signed in as <strong>{email}</strong>. Your name, songs, playlists, artists and shows are saved to your account. Friends you add see your name and artists.</p>
      <p>Signing out takes them off this device. They&apos;re back when you sign in again.</p>
      <p className="ac-error" role="alert">{error}</p>
      <div className="ac-buttons">
        <button type="button" className="is-main" disabled={isBusy} onClick={() => attempt(signOut, "Couldn't save your latest changes, so you're still signed in. Try again.")}>sign out</button>
        <button type="button" disabled={isBusy} onBlur={() => setSure(false)} onClick={() => (isSure ? attempt(deleteAccount, "Couldn't delete it. Try again in a moment.") : setSure(true))}>
          {isSure ? "tap again to delete for good" : "delete account"}
        </button>
      </div>
    </div>
  );
};

// A pop-up that's open for as long as it's on the page.
export function PopUp({ label, onClose, children }) {
  const dialog = useRef(null);
  useEffect(() => dialog.current.showModal(), []);
  const close = () => dialog.current?.close();
  return (
    <dialog ref={dialog} className="ac" aria-label={label} onClose={onClose} onClick={(event) => event.target === event.currentTarget && close()}>
      <button type="button" className="ac-close" aria-label="Close" onClick={close}>
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" /></svg>
      </button>
      {children(close)}
    </dialog>
  );
}

// Asks them to sign in for something they just did.
export const SignInFor = ({ title, why, onClose }) => (
  <PopUp label={title} onClose={onClose}>{(close) => <SignInForm title={title} why={why} onDone={close} />}</PopUp>
);

// The button on the visitor's page, and the pop-up it opens. With `isSignInOnly` the button goes once they're
// in, but the pop-up stays to ask for their name.
export default function Account({ label = "sign in", isSignInOnly = false, onEnter = () => {} }) {
  const user = useAccount();
  const dialog = useRef(null);
  const [view, setView] = useState(null); // Stays the same until it closes, as signing in changes `user`
  const open = () => {
    setView(user ? "manage" : "sign in");
    dialog.current.showModal();
  };
  const close = () => dialog.current.close();
  return (
    <>
      {!(user && isSignInOnly) && <button type="button" className="ac-open" onClick={open}>{user ? "account" : label}</button>}
      <dialog ref={dialog} className="ac" aria-label={view === "manage" ? "Your account" : "Sign in"} onClose={() => setView(null)} onClick={(event) => event.target === event.currentTarget && close()}>
        <button type="button" className="ac-close" aria-label="Close" onClick={close}>
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" /></svg>
        </button>
        {view === "sign in" && <SignInForm onEnter={onEnter} onDone={close} />}
        {view === "manage" && <Manage email={user?.email} onDone={close} />}
      </dialog>
    </>
  );
}
