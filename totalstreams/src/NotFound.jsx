import { Link } from "react-router-dom";
import MenuBar from "./Menu";
import usePageTitle from "./usePageTitle";
import "./AlbumPage.css";
import "./Home.css";
import "./You.css";
import "./Friends.css";

// Any address the site doesn't have.
export default function NotFoundPage() {
  usePageTitle("Page not found");
  return (
    <div className="ap hp yo">
      <main className="fr-invite">
        <h1 className="ap-title">Page not found</h1>
        <p>The link may be old or mistyped.</p>
        <Link to="/" className="line">Go to Discover</Link>
        <Link to="/search" className="line">Search for music</Link>
      </main>
      <MenuBar />
    </div>
  );
}
