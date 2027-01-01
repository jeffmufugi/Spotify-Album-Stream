export default function timeAgo(date) {
  const minutes = Math.max(1, Math.round((Date.now() - new Date(date)) / 60000));
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  const days = Math.round(hours / 24);
  return hours < 24 ? `${hours}h ago` : days < 60 ? `${days}d ago` : days < 365 ? `${Math.round(days / 30)}mo ago` : `${Math.floor(days / 365)}y ago`;
}
