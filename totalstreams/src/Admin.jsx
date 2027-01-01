import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, Navigate } from "react-router-dom";
import { callDatabase, getToken, resume, useAccount, useIsAdmin } from "./account";
import { setOwner } from "./count";
import EmailLog from "./EmailLog";
import EventPicks from "./EventPicks";
import { hideEmail } from "./hideEmail";
import MenuBar from "./Menu";
import Moderation from "./Moderation";
import { hasReviews } from "./reviewStore";
import usePageTitle from "./usePageTitle";
import "./AlbumPage.css";
import "./Home.css";
import "./Playlists.css";
import "./You.css";
import "./Admin.css";

const isSample = import.meta.env.DEV && new URLSearchParams(window.location.search).has("sample"); // /admin?sample shows the design with made-up numbers
const RANGES = [7, 30, 90];
const STORAGE = 500 * 1024 * 1024; // On Supabase's free plan
const MEASURES = [
  { key: "visits", name: "Visitors", hint: "each person once a day" },
  { key: "fresh", name: "First-timers", hint: "never been here before" },
  { key: "views", name: "Pages opened" },
  { key: "plays", name: "Songs played" },
];
const DEVICES = { phone: "Phone", computer: "Computer" };
const full = (number) => Number(number).toLocaleString("en-US");
const showDay = (day, more) => new Date(`${day}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", ...more });
const sum = (list, key) => list.reduce((total, item) => total + item[key], 0);

const fetchLookups = async () => {
  const response = await fetch("/api/usage", { headers: { Authorization: `Bearer ${await getToken()}` } });
  if (!response.ok) throw new Error("Couldn't check");
  return (await response.json()).lookups;
};
const fetchStats = async (days) => {
  if (import.meta.env.DEV && isSample) return (await import("./adminSample")).default(days);
  const [stats, people, emails, lookups] = await Promise.all([callDatabase("admin_stats", { days }), callDatabase("admin_accounts"), callDatabase("admin_emails").catch(() => null), fetchLookups().catch(() => undefined)]);
  return { ...stats, people, emails, lookups };
};

// How a number compares with the same number of days before. Nothing until those days were counted too.
const Change = ({ now, before, days }) => {
  if (!before) return null;
  const change = Math.round(((now - before) / before) * 100);
  return <span className="ad-change">{change > 0 ? "↑" : change < 0 ? "↓" : "="} {full(Math.abs(change))}% vs prior {days} days</span>;
};

// The top of the scale: a round number at or above the biggest day.
const roundUp = (number) => {
  const size = 10 ** Math.floor(Math.log10(Math.max(number, 1)));
  return Math.max(4, [1, 2, 4, 5, 10].map((step) => step * size).find((step) => step >= number));
};

const Chart = ({ daily, measure }) => {
  const [on, setOn] = useState(null);
  const top = roundUp(Math.max(...daily.map((day) => day[measure.key])));
  const shown = daily[on];
  return (
    <figure className="ad-chart">
      <div className="ad-plot" onPointerLeave={() => setOn(null)}>
        {[1, 0.5, 0].map((part) => (
          <span key={part} className="ad-line" style={{ bottom: `${part * 100}%` }}><i>{full(top * part)}</i></span>
        ))}
        <div className="ad-bars">
          {daily.map((day, index) => (
            <button
              key={day.day}
              type="button"
              className={index === on ? "is-on" : ""}
              aria-label={`${showDay(day.day)}: ${full(day[measure.key])}`}
              onPointerEnter={() => setOn(index)}
              onPointerDown={() => setOn(index)}
              onFocus={() => setOn(index)}
              onBlur={() => setOn(null)}
            >
              <span style={{ height: `${(day[measure.key] / top) * 100}%` }} />
            </button>
          ))}
        </div>
        {shown && (
          <p className="ad-tip" style={{ left: `clamp(70px, ${((on + 0.5) / daily.length) * 100}%, calc(100% - 70px))` }}>
            <strong>{full(shown[measure.key])}</strong>
            {showDay(shown.day, { weekday: "short" })}
          </p>
        )}
      </div>
      <figcaption>
        <span>{showDay(daily[0].day)}</span>
        <span>Today</span>
      </figcaption>
      <details className="ad-table">
        <summary>See every day</summary>
        <div>
          <table>
            <thead><tr><th scope="col">Day</th>{MEASURES.map(({ key, name }) => <th key={key} scope="col">{name}</th>)}</tr></thead>
            <tbody>
              {daily.toReversed().map((day) => (
                <tr key={day.day}><th scope="row">{showDay(day.day)}</th>{MEASURES.map(({ key }) => <td key={key}>{full(day[key])}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
};

// A ranked list with a bar behind each count. `to` makes the address a name leads to.
const Ranked = ({ title, nav, list = [], to, show = ({ label, item }) => label || item, most = 10 }) => (
  <section className="ad-ranked">
    <h2 data-nav={nav}>{title}</h2>
    {list.length === 0 && <p className="ad-none">Nothing yet.</p>}
    <ol>
      {list.slice(0, most).map((entry) => {
        const [name, artist] = show(entry).split(" · ");
        return (
          <li key={entry.item}>
            <span className="ad-name">
              {to ? <Link to={to(entry.item)}><span className="line">{name}</span></Link> : name}
              {artist && <span className="ap-by">{artist}</span>}
            </span>
            <span className="ad-count">{full(entry.n)}</span>
            <span className="ad-bar" style={{ width: `${(entry.n / list[0].n) * 100}%` }} />
          </li>
        );
      })}
    </ol>
  </section>
);

// How many of the visits that saw each part of a page used it, to see whether each earns its place.
const PARTS = {
  Discover: { top: "Top of the page", artists: "Your artists", year: "Your year", lane: "In your lane", comebacks: "Old songs, new to the charts", tour: "On tour", new: "New releases", charts: "Charts" },
  Culture: { talk: "Top stories", song: "Why this song exists", watch: "Worth the watch?", headlines: "Headlines" },
};
const OPENED = { story: "Opened a story", video: "Played a video", podcast: "Played a podcast" };
const totalOf = (list, name) => list.find(({ item }) => item === name)?.n ?? 0;
const share = (part, whole) => whole > 0 && ` · ${Math.round((part / whole) * 100)}%`;
const PageUse = ({ page, seen = [], used = [], children }) => (
  <section>
    <h2 data-nav={page}>{page}</h2>
    {children}
    <dl>
      {Object.entries(PARTS[page]).map(([item, name]) => (
        <div key={item}><dt>{name}</dt><dd>{full(totalOf(used, item))} of {full(totalOf(seen, item))}{share(totalOf(used, item), totalOf(seen, item))}</dd></div>
      ))}
    </dl>
  </section>
);
// Also how many looks at Culture led to opening something.
const CultureUse = ({ list = [], ...uses }) => {
  const looks = totalOf(list, "culture");
  return (
    <PageUse page="Culture" {...uses}>
      <p className="ad-big">{full(looks)}</p>
      <dl>
        {Object.entries(OPENED).map(([item, name]) => (
          <div key={item}><dt>{name}</dt><dd>{full(totalOf(list, item))}{share(totalOf(list, item), looks)}</dd></div>
        ))}
      </dl>
    </PageUse>
  );
};

const showDate = (time) => (time ? new Date(time).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "–");
const SAVED = ["artists", "songs", "playlists", "shows", "friends"];

// Everyone with an account, the newest first.
const People = ({ people, showEmail, isHidden, onHide }) => (
  <section className="ad-people">
    <div className="ad-mail-head">
      <h2 data-nav="People">Who signed up</h2>
      {people.length > 0 && <button type="button" className="ad-reveal" onClick={onHide}><span className="line">{isHidden ? "show emails" : "hide emails"}</span></button>}
    </div>
    {people.length === 0 && <p className="ad-none">Nobody yet.</p>}
    {people.length > 0 && (
      <div className="ad-scroll" tabIndex={0} role="region" aria-label="Who signed up">
        <table>
          <thead><tr>{["Email", "Name", "Joined", "Last sign-in", "Artists", "Songs", "Playlists", "Shows", "Friends"].map((title) => <th key={title} scope="col">{title}</th>)}</tr></thead>
          <tbody>
            {people.map((person) => (
              <tr key={person.id}>
                <th scope="row">{showEmail(person.email)}</th>
                <td>{person.finished ? person.name || "–" : "Never entered the code"}</td>
                <td>{showDate(person.joined)}</td>
                <td>{showDate(person.seen)}</td>
                {SAVED.map((key) => <td key={key}>{full(person[key])}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )}
  </section>
);

const Meter = ({ name, part, children }) => (
  <div className="ad-meter">
    <h3>{name}</h3>
    <p>{children}</p>
    {part !== undefined && <span className={part > 0.85 ? "is-high" : ""}><i style={{ width: `${Math.min(100, Math.max(1, part * 100))}%` }} /></span>}
  </div>
);

const Stats = ({ data, days }) => {
  const [chosen, setChosen] = useState("visits");
  const [isHidden, setHidden] = useState(true); // People's emails, again on every visit
  const showEmail = isHidden ? hideEmail : (email) => email;
  const measure = MEASURES.find(({ key }) => key === chosen);
  const { daily, before, top, accounts, followed, size, lookups, since, people, emails } = data;
  const isWhole = since && since <= new Date(new Date(`${daily[0].day}T12:00:00`) - days * 864e5).toISOString().slice(0, 10);
  const used = lookups?.limit ? 1 - lookups.left / lookups.limit : undefined;
  return (
    <>
      <section>
        <h2 className="pl-heading" data-nav="Visits">Visits</h2>
        <div className="ad-tiles">
          {MEASURES.map(({ key, name, hint }) => (
            <button key={key} type="button" aria-pressed={key === chosen} onClick={() => setChosen(key)}>
              <span>{name}</span>
              <strong>{full(sum(daily, key))}</strong>
              {(isWhole || isSample) && before[key] ? <Change now={sum(daily, key)} before={before[key]} days={days} /> : hint && <span className="ad-change">{hint}</span>}
            </button>
          ))}
        </div>
        <Chart daily={daily} measure={measure} />
      </section>
      <div className="ad-columns">
        <Ranked title="Top albums" nav="Music" list={top.album} to={(id) => `/album?id=${id}`} />
        <Ranked title="Top artists" list={top.artist} to={(id) => `/artistinfo?id=${id}`} />
        <Ranked title="Most played songs" list={top.play} />
      </div>
      <div className="ad-columns">
        <Ranked title="Pages" nav="Pages" list={top.page} most={11} show={({ item }) => item[0].toUpperCase() + item.slice(1)} />
        <Ranked title="Where they came from" list={top.source} show={({ item }) => (item === "direct" ? "Typed in, or an app" : item)} />
        <Ranked title="Phone or computer" list={top.device} show={({ item }) => DEVICES[item]} />
      </div>
      <div className="ad-columns"><PageUse page="Discover" seen={top.seen} used={top.used} /></div>
      <div className="ad-columns is-four">
        <section>
          <h2 data-nav="Accounts">Accounts</h2>
          <p className="ad-big">{full(accounts.total)}</p>
          <dl>
            <div><dt>New</dt><dd>{full(accounts.fresh)}</dd></div>
            <div><dt>Saved something</dt><dd>{full(accounts.active)}</dd></div>
            <div><dt>Friendships, all time</dt><dd>{full(accounts.friendships)}</dd></div>
          </dl>
        </section>
        <CultureUse list={top.open} seen={top.seen} used={top.used} />
        <Ranked title="Most followed artists" list={followed} to={(id) => `/artistinfo?id=${id}`} />
        <section>
          <h2 data-nav="Limits">Limits</h2>
          <Meter name="Spotify lookups this month" part={used}>
            {lookups ? <>{full(lookups.left)} left{lookups.limit && <> of {full(lookups.limit)}</>}{lookups.resets && <>, starts over {new Date(lookups.resets).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</>}</> : lookups === null ? "Shows after the next new album or artist is looked up." : "Couldn't check right now."}
          </Meter>
          <Meter name="Database" part={size / STORAGE}>{Math.round(size / 1024 / 1024)} MB of 500 MB</Meter>
        </section>
      </div>
      {hasReviews && <Moderation />}
      <EventPicks />
      <People people={people} showEmail={showEmail} isHidden={isHidden} onHide={() => setHidden(!isHidden)} />
      <EmailLog emails={emails} people={people} showEmail={showEmail} />
    </>
  );
};

// Usage numbers and accounts, for admins only. The database refuses anyone else, whatever this page shows.
export default function AdminPage() {
  usePageTitle("Admin");
  const user = useAccount();
  const isAdmin = useIsAdmin();
  const [isReady, setReady] = useState(isSample);
  const [days, setDays] = useState(30);
  useEffect(() => {
    resume().catch(() => {}).finally(() => setReady(true));
  }, []);
  const stats = useQuery({
    queryKey: ["admin", user?.id, days],
    queryFn: () => fetchStats(days),
    enabled: isSample || Boolean(user),
    staleTime: 60 * 1000,
    gcTime: 0, // Gone when the page closes
    placeholderData: (previous, query) => (query?.queryKey[1] === user?.id ? previous : undefined), // The last range stays while the next loads
  });
  const isIn = stats.isSuccess && !isSample;
  useEffect(() => {
    if (isIn) setOwner();
  }, [isIn]);
  const isRefused = stats.error?.message === "Admins only";

  // For everyone else there is no page here. Until it's clear who this is, it stays empty.
  if (isRefused) return <Navigate to="/" replace />;
  if (!isAdmin && !isSample && !stats.data) return stats.isError || (isReady && !user) ? <Navigate to="/" replace /> : null;

  return (
    <div className="ap hp yo ad">
      <div className="ad-glow" />
      <main>
        <header className="ad-head">
          <div>
            <p className="ap-kind"><Link to="/you" className="line">← Your page</Link></p>
            <h1 className="ap-title ad-title">Admin</h1>
          </div>
          {stats.data && (
            <div className="ad-ranges" role="group" aria-label="How far back">
              {RANGES.map((range) => <button key={range} type="button" aria-pressed={range === days} onClick={() => setDays(range)}><span className="line">{range} days</span></button>)}
            </div>
          )}
        </header>
        {isSample && <p className="ad-note">Made-up numbers, just to see the design. The real ones only show on the live site, to you.</p>}
        {!isReady || (stats.isLoading && user) ? (
          <p role="status">Loading…</p>
        ) : stats.data ? (
          <div className={stats.isPlaceholderData ? "is-loading" : ""}><Stats data={stats.data} days={stats.data.daily.length} /></div>
        ) : (
          <p role="alert">Couldn&apos;t load the numbers. Try again in a moment.</p>
        )}
      </main>
      <MenuBar />
    </div>
  );
}
