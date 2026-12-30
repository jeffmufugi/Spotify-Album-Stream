import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { LONGEST_NAME, setName, useProfile } from "./profile";

// The visitor's name, as the title of their page. Without one, it asks for it: a tap turns the question
// into a field. After that it's changed in their account (see SignIn.jsx).
export default function YouName() {
  const { name } = useProfile();
  const [draft, setDraft] = useState(null); // What they're typing, while they are
  const input = useRef(null);
  const button = useRef(null);

  const ask = () => {
    flushSync(() => setDraft("")); // Phones only open the keyboard for a field that's there right away
    input.current.focus();
  };

  // Leaving the field another way keeps the name too, but doesn't take the focus back.
  const close = (isSaved, isFocused) => {
    if (isSaved) setName(draft.trim());
    flushSync(() => setDraft(null));
    if (isFocused) button.current?.focus({ preventScroll: true });
  };

  if (draft !== null) {
    return (
      <form
        className="yo-naming"
        onSubmit={(event) => {
          event.preventDefault();
          close(true, true);
        }}
      >
        <h1 className="pl-heading">Your page</h1>
        <input
          ref={input}
          className="ap-title pl-title"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => event.key === "Escape" && close(false, true)}
          onBlur={() => input.current && close(true, false)}
          placeholder="Name or alias"
          aria-label="Your name or alias"
          maxLength={LONGEST_NAME}
          enterKeyHint="done"
          spellCheck={false}
          autoComplete="off"
        />
        {/* Pressing it would leave the field first, which closes this */}
        <button type="submit" className="yo-edit" onPointerDown={(event) => event.preventDefault()} onMouseDown={(event) => event.preventDefault()}>done</button>
      </form>
    );
  }

  if (name.trim()) return <h1 className="ap-title">{name}</h1>;

  return (
    <h1 className="ap-title yo-name">
      <button ref={button} type="button" onClick={ask}>
        <span className="yo-name-text">What&apos;s your name?</span>{" "}
        <span className="yo-edit">
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10.8 2.7l2.5 2.5L5.6 12.9l-3.1.6.6-3.1zM9.2 4.3l2.5 2.5" /></svg>
          add it
        </span>
      </button>
    </h1>
  );
}
