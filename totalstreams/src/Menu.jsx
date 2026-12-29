import { NavLink } from "react-router-dom";

export default function MenuBar() {
  return (
    <nav className="menu-bar">
      <NavLink to="/" end>Home</NavLink>
      <NavLink to="/search">Search</NavLink>
      <NavLink to="/vs">Versus</NavLink>
      <NavLink to="/culture">Culture</NavLink>
      <NavLink to="/playlists">Playlists</NavLink>
    </nav>
  );
}
