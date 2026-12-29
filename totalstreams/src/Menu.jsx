import { NavLink } from "react-router-dom";

export default function MenuBar() {
  return (
    <nav className="menu-bar">
      <NavLink to="/" end>Discover</NavLink>
      <NavLink to="/culture">Culture</NavLink>
      <NavLink to="/search">Search</NavLink>
      <NavLink to="/vs">Versus</NavLink>
      <NavLink to="/playlists">Playlists</NavLink>
    </nav>
  );
}
