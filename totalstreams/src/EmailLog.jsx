import { useState } from "react";

const KINDS = { first: "First code", "sign-in": "Sign-in code" };
const FRESH = 60 * 60 * 1000; // How long a code works, unless it's changed in Supabase
const showTime = (time) => new Date(time).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

const outcome = ({ sent_at, used_at }) => {
  if (used_at) return `Signed in ${showTime(used_at)}`;
  return Date.now() - new Date(sent_at) < FRESH ? "Not used yet" : "Never used";
};

// Every sign-in email of the last 90 days, the newest first (see supabase/emails.sql). It has no codes in it,
// as those work like passwords. `emails` is null when the database doesn't have the log yet.
export default function EmailLog({ emails, people: accounts, showEmail }) {
  const [person, setPerson] = useState("");
  const people = [...new Map((emails ?? []).map(({ user_id, email }) => [user_id, email]))].sort((a, b) => a[1].localeCompare(b[1]));
  const nameOf = (id) => accounts.find((account) => account.id === id)?.name; // Hidden emails can look the same
  const shown = (emails ?? []).filter(({ user_id }) => !person || user_id === person);
  return (
    <section className="ad-people">
      <div className="ad-mail-head">
        <h2 data-nav="Emails">Sign-in emails</h2>
        {people.length > 1 && (
          <select aria-label="Whose emails" value={person} onChange={(event) => setPerson(event.target.value)}>
            <option value="">Everyone</option>
            {people.map(([id, email]) => <option key={id} value={id}>{[showEmail(email), nameOf(id)].filter(Boolean).join(" · ")}</option>)}
          </select>
        )}
      </div>
      {!emails && <p className="ad-none">Couldn&apos;t load these. If the log isn&apos;t set up yet, run supabase/emails.sql in Supabase.</p>}
      {emails && shown.length === 0 && <p className="ad-none">None in the last 90 days.</p>}
      {shown.length > 0 && (
        <>
          <p className="ad-note">Sent means our email service took it, not that it reached their inbox. Codes are private, so they&apos;re never kept here.</p>
          <div className="ad-scroll ad-mail" tabIndex={0} role="region" aria-label="Sign-in emails">
            <table>
              <thead><tr>{["Account", "Sent", "Email", "Result"].map((title) => <th key={title} scope="col">{title}</th>)}</tr></thead>
              <tbody>
                {shown.map((mail) => (
                  <tr key={mail.id}>
                    <th scope="row">{showEmail(mail.email)}</th>
                    <td>{showTime(mail.sent_at)}</td>
                    <td>{KINDS[mail.kind]}</td>
                    <td>{outcome(mail)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
