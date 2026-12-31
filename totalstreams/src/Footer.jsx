import InstallApp from "./InstallApp";

// The end of every page: any credits the page needs, the copyright line, and the site's name.
export default function Footer({ children }) {
  return (
    <footer className="ap-footer">
      {children}
      {children && <br />}
      © 2025 jeffmufugi llc. All rights reserved.
      <p className="site-name">Euphonia</p>
      <p>See what the world is really streaming.</p>
      <InstallApp />
    </footer>
  );
}
