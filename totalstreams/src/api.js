export const getJson = async (path) => {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`Request failed: ${response.status}`);
  return response.json();
};

// Spotify serves each album cover in several sizes; this picks the 640px one.
export const largeCover = (url) => url?.replace(/ab67616d0000[0-9a-f]{4}/, "ab67616d0000b273");
