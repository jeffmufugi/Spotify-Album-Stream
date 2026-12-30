import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import findAlbumPage from "./findAlbumPage";

// Leads to an album's page here. With `to` it's a plain link. Otherwise `find` says what to look for (see
// findAlbumPage.js), which only happens once it's tapped.
export default function AlbumLink({ to, state, find, children, onClick, ...props }) {
  const client = useQueryClient();
  const navigate = useNavigate();
  const [message, setMessage] = useState(null);
  const label = typeof children === "function" ? children(message) : message ?? children;
  if (to) return <Link to={to} state={state} onClick={onClick} {...props}>{label}</Link>;

  const open = async () => {
    if (message) return;
    setMessage("finding it…");
    try {
      const page = await findAlbumPage(client, find);
      if (page) return navigate(page.to, { state: page.state });
      setMessage("not on Spotify yet");
    } catch {
      setMessage("couldn't open it");
    }
    setTimeout(() => setMessage(null), 2500);
  };
  return <button type="button" onClick={open} {...props}>{label}</button>;
}
