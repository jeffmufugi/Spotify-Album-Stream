// Which one of a few is showing, as short lines. Only on phones, where a finger flicks through them (see News.css).
export default function Place({ count, index, className = "" }) {
  return <span className={`np-place ${className}`} aria-hidden="true">{Array.from({ length: count }, (_, place) => <i key={place} className={place === index ? "is-on" : undefined} />)}</span>;
}
