import { Link } from "react-router-dom";
import { CONTACT, UPDATED } from "./contact";
import MenuBar from "./Menu";
import usePageTitle from "./usePageTitle";
import "./AlbumPage.css";
import "./Home.css";
import "./Privacy.css";

const Out = ({ href, children }) => <a href={href} className="line" target="_blank" rel="noreferrer">{children}</a>;

export default function TermsPage() {
  usePageTitle("Terms");
  return (
    <div className="ap hp">
      <main className="pv">
        <p className="ap-kind"><Link to="/" className="line">← Discover</Link></p>
        <h1 className="ap-title">Terms</h1>
        <p>Last updated {UPDATED}</p>
        <p>These are the rules for using Euphonia, the site and its apps. Euphonia is run by Jeff Mufugi (&ldquo;we&rdquo; and &ldquo;us&rdquo; here). By using it, you agree to these terms. If you don&apos;t agree, please don&apos;t use it. The <Link to="/privacy" className="line">Privacy page</Link> says what we keep about you.</p>
        <h2>Who can use it</h2>
        <p>You must be at least 13 to use Euphonia, or older if your country asks for it. If you&apos;re under 18, a parent or guardian must agree to these terms for you.</p>
        <h2>Your account</h2>
        <p>Use an email that&apos;s yours, and don&apos;t share your sign-in codes. You&apos;re responsible for what happens in your account. You can delete it any time from Your page.</p>
        <h2>What you post</h2>
        <p>Your reviews, username and playlists stay yours. You let us store them, and show your reviews and username to everyone, for free, so Euphonia can work. That ends when you delete them.</p>
        <p>Only post what you wrote yourself or have the right to share. Don&apos;t post hate, threats, harassment, sexual content, spam, links, lies about someone, other people&apos;s private details or anything illegal. Don&apos;t pretend to be someone else, or post fake or paid ratings.</p>
        <p>Reviews are the opinions of the people who wrote them, not ours. We can hide or remove any review, and ban anyone who breaks these rules. You can report a review with the button under it when you&apos;re signed in. If we got something wrong about yours, write to us.</p>
        <h2>Using the site fairly</h2>
        <p>Euphonia is for your own personal use. Don&apos;t copy it in bulk, use bots or scrapers on it, overload it, get around its limits, break into it or resell any part of it.</p>
        <h2>The numbers</h2>
        <p>Stream counts, charts, royalties, show dates and everything else here are for information and fun. They come from other sources or are our own estimates, and they can be late, incomplete or wrong. Check with the source before you rely on one, buy a ticket or make a business decision.</p>
        <h2>Other people&apos;s work</h2>
        <p>Music, covers, photos, videos, articles, names and logos belong to their owners. Song previews are provided courtesy of iTunes. Euphonia isn&apos;t made, sponsored or approved by Spotify, Apple, YouTube, or any artist, label, venue or publication shown here.</p>
        <p>Links and players from other companies follow those companies&apos; own terms. When you watch a YouTube video here, you also agree to <Out href="https://www.youtube.com/t/terms">YouTube&apos;s Terms of Service</Out>.</p>
        <p>Euphonia&apos;s own name, design, code and writing belong to us.</p>
        <h2 id="copyright">Copyright complaints</h2>
        <p>If something here uses your work without permission, email <a href={`mailto:${CONTACT}`} className="line">{CONTACT}</a> with:</p>
        <p>1. The work that&apos;s yours.<br />2. A link to where it is on Euphonia.<br />3. Your name, address, phone number and email.<br />4. A statement that you believe in good faith that the use isn&apos;t allowed by the owner, their agent or the law.<br />5. A statement that what you sent is accurate and, under penalty of perjury, that you&apos;re the owner or can act for them.<br />6. Your physical or electronic signature.</p>
        <p>If yours was taken down by mistake, write to the same address and tell us why. We ban people who post others&apos; work again and again.</p>
        <h2>No promises</h2>
        <p>Euphonia is free and comes &ldquo;as is&rdquo; and &ldquo;as available&rdquo;. As far as the law allows, we make no warranties of any kind, including that it&apos;s accurate, always working, fit for a certain purpose or free of others&apos; rights.</p>
        <p>As far as the law allows, we aren&apos;t liable for indirect, incidental, special or consequential losses, or for lost data or profits, from using Euphonia. If we are liable for anything, it&apos;s for no more than US$100 in total. Some places don&apos;t allow these limits, so parts may not apply to you, and nothing here takes away rights the law says you keep.</p>
        <h2>Changes and endings</h2>
        <p>We can change or stop any part of Euphonia, and close accounts that break these terms. If we change these terms, the date at the top changes too. Using Euphonia after that means you agree to the new ones. If one part of these terms can&apos;t be enforced, the rest still applies.</p>
        <h2>Contact</h2>
        <p>Questions, complaints or legal notices: <a href={`mailto:${CONTACT}`} className="line">{CONTACT}</a>.</p>
      </main>
      <MenuBar />
    </div>
  );
}
