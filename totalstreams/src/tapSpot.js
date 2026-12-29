// Where the bubble should open for a tapped link. Ctrl, Cmd and Shift clicks return null and
// follow the link as usual.
export default function tapSpot(event) {
  if (event.metaKey || event.ctrlKey || event.shiftKey) return null;
  event.preventDefault();
  const { left, width, top, bottom } = (event.currentTarget.closest(".ap-row") ?? event.currentTarget).getBoundingClientRect();
  return { x: event.clientX || left + width / 2, top, bottom };
}
