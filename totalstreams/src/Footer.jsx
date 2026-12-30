// The end of every page: the site's name, any credits the page needs, and the copyright line.
export default function Footer({ children }) {
  return (
    <footer className="ap-footer">
      <p className="site-name">Euphonia</p>
      {children}
      {children && <br />}
      © 2025 Euphonia Mfg LLC. All rights reserved.
    </footer>
  );
}
