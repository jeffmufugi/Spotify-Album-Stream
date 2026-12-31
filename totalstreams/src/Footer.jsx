import { Link } from "react-router-dom";
import InstallApp from "./InstallApp";

// The end of every page: any credits the page needs, the copyright line, and the site's name.
export default function Footer({ children }) {
  return (
    <footer className="ap-footer">
      {children}
      {children && <br />}
      © 2025–2026 Jeff Mufugi. All rights reserved. <Link to="/terms" className="line">Terms</Link> · <Link to="/privacy" className="line">Privacy</Link>
      <p className="site-name">Euphonia</p>
      <p>See what the world is really streaming.</p>
      <InstallApp />
    </footer>
  );
}
