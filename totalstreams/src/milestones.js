// The next big round number each song is about to pass. Also used by api/_daily.js, to know which songs to count.
const MILLION = 1e6;
export const BILLION = 1e9;
const MARKS = [100 * MILLION, 250 * MILLION, 500 * MILLION];
const DAY = 24 * 60 * 60 * 1000;
const CLOSE = 0.9; // How far along a song is before it's worth counting every day

export const nextMark = (streams) => MARKS.find((mark) => mark > streams) ?? (Math.floor(streams / BILLION) + 1) * BILLION;
export const isClose = ({ streams }) => streams > 0 && streams / nextMark(streams) >= CLOSE;

// "1 billion", "250 million"
export const sayMark = (mark) => (mark >= BILLION ? `${mark / BILLION} billion` : `${mark / MILLION} million`);

// The songs that pass their next mark within `most` days at the latest day's pace, the soonest first, each with
// { mark, pace, days, at }. `daily` is /api/daily's, and `counted` is when the songs' streams were.
export const racesOf = (songs, daily, counted, most = 120, now = Date.now()) =>
  songs
    .flatMap((song) => {
      const pace = daily[song.id]?.streams;
      if (!pace || !song.streams || now - Date.parse(daily[song.id].updated) > 8 * DAY) return [];
      const mark = nextMark(song.streams);
      const at = Date.parse(counted) + ((mark - song.streams) / pace) * DAY;
      const days = Math.ceil((at - now) / DAY);
      return days <= most ? [{ ...song, mark, pace, at, days: Math.max(0, days) }] : [];
    })
    .sort((a, b) => a.at - b.at);

// About how many streams a song has by now, never past its mark, as nobody has counted that yet.
export const streamsNow = ({ streams, pace, mark }, counted, now = Date.now()) =>
  Math.min(mark - 1, Math.floor(streams + (pace * Math.max(0, now - Date.parse(counted))) / DAY));
