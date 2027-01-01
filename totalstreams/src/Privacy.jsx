import { Link } from "react-router-dom";
import { hasCaptcha } from "./captcha";
import { CONTACT, UPDATED } from "./contact";
import MenuBar from "./Menu";
import { hasReviews } from "./reviewStore";
import usePageTitle from "./usePageTitle";
import "./AlbumPage.css";
import "./Home.css";
import "./Privacy.css";

export default function PrivacyPage() {
  usePageTitle("Privacy");
  return (
    <div className="ap hp">
      <main className="pv">
        <p className="ap-kind"><Link to="/you" className="line">← Your page</Link></p>
        <h1 className="ap-title">Privacy</h1>
        <p>Last updated {UPDATED}</p>
        <h2>Without an account</h2>
        <p>Your name, songs, playlists, artists, shows, history, what you save for later and the year you turned 17 are kept in your browser, not with us.</p>
        <p>To show you new videos, songs and shows, your page looks up the artists you follow, without your name.</p>
        <h2>With an account</h2>
        <p>We keep your email, your name, and the songs, playlists, artists and shows you saved, so your page works on all your devices. Your listening history, and the videos, stories, podcasts and albums you save for later, stay on the device.</p>
        <p>Your email is only used to send you sign-in codes. We don&apos;t sell it, show it to other people on the site or send you ads. The site&apos;s owner can see each account&apos;s email, name, when it joined and last signed in, and how many artists, songs, playlists, shows and friends it has. For 90 days they can also see when we emailed you a code and whether you signed in with it, but never the code. Supabase stores accounts for us, and an email service delivers the codes.</p>
        {hasCaptcha && <p>When you open the sign-in form, Cloudflare checks that you&apos;re a person, so bots can&apos;t send code emails to people. It sees your browser and connection to do that.</p>}
        <h2>Friends</h2>
        <p>If you add a friend, you see each other&apos;s name and the artists you follow, and nothing else. Anyone with your invite link can see your name and add you. You can make a new link or remove someone any time, and removing ends it for both of you.</p>
        {hasReviews && (
          <>
            <h2>Ratings and reviews</h2>
            <p>Reviews are public. Anyone can read yours, with your username, your stars and the day you wrote it. A rating without a review only counts toward the album&apos;s score, without your username. Your email never shows.</p>
            <p>You can change or remove yours any time. Anyone signed in can report a review, and the site&apos;s owner can hide reviews and ban people who post hate, spam or links. We keep who reported what, and only the owner can see how often a review was reported and why.</p>
          </>
        )}
        <h2>Counting visits</h2>
        <p>We count how many people visit, the pages, albums and artists they open, which parts of Discover and Culture they see and use, whether they open a story, video or podcast on Culture, the songs they play, the site they came from, and whether they&apos;re on a phone or a computer. These are only totals for each day. Calling a video “worth it” or “skip it” adds one to that video&apos;s total. There are no tracking cookies, and nothing in them says who you are.</p>
        <p>We don&apos;t track you across other sites, so the site works the same with Do Not Track or Global Privacy Control on.</p>
        <p>We also count accounts, and which artists are followed the most.</p>
        <p>So nobody can overload the site, we count how many new searches, albums and artists each connection looks up. We keep a scrambled copy of its address for about an hour to do that.</p>
        <h2>Shows near you</h2>
        <p>To offer shows near you, Vercel, which hosts the site, estimates your city from your connection. Only your browser keeps the answer, and we never ask for your exact location. Like any host, Vercel sees your connection&apos;s address when you visit.</p>
        <p>To list small shows and parties, your browser sends us the name of the closest big city, or the one you chose. Concerts come from Ticketmaster, which only gets the city from us and nothing about you. Opening an event takes you to the site that has it, such as Ticketmaster, Partiful or Posh, which follows its own privacy rules.</p>
        <h2>Match links</h2>
        <p>If you send a friend a match link, the link itself holds your name and up to 24 of your songs. Anyone with the link can see them.</p>
        <h2>Other sites</h2>
        <p>Pictures, videos and song previews come from Spotify, Apple and YouTube, and story pictures from the publications that ran them. They can see that your browser asked for them. Posts from X and Instagram only load if you open one from a story.</p>
        <p>Players and posts from other companies can use cookies of their own, and follow their own privacy rules. YouTube&apos;s are in <a href="https://policies.google.com/privacy" className="line" target="_blank" rel="noreferrer">Google&apos;s Privacy Policy</a>.</p>
        <h2>How long we keep things</h2>
        <p>What&apos;s in your account stays until you change it or delete the account. The log of code emails is cleared after about 90 days. The daily totals have nobody&apos;s name in them, and we keep them.</p>
        <h2>Children</h2>
        <p>Accounts are for people 13 and older. If you think a younger child made one, tell us and we&apos;ll delete it.</p>
        <h2>Leaving</h2>
        <p>Open Your page, then Account, then Delete account. Your email and everything saved with it{hasReviews && ", your ratings and reviews too,"} is deleted from our database right away. What&apos;s saved in your browser stays there.</p>
        <h2>Contact</h2>
        <p>To ask about your information, or to see, correct or delete it, email <a href={`mailto:${CONTACT}`} className="line">{CONTACT}</a>. If this page changes, so does the date at the top.</p>
      </main>
      <MenuBar />
    </div>
  );
}
