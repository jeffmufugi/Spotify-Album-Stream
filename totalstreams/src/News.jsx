import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getJson } from "./api";
import Arrow from "./Arrow";
import MenuBar from "./Menu";
import "./AlbumPage.css";
import "./Home.css";
import "./News.css";

const SLIDES = 6;
const PER_SITE = 3; // Slides from the same site
const ROW = 4; // Cards across under "More stories"
const SHARP = 800; // Narrower photos look blurry in the slideshow

const timeAgo = (date) => {
  const minutes = Math.max(1, Math.round((Date.now() - new Date(date)) / 60000));
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  return hours < 24 ? `${hours}h ago` : `${Math.round(hours / 24)}d ago`;
};

// How wide a story's photo is, or 0 when its site doesn't share it or takes too long.
const photoWidth = ({ image }) =>
  new Promise((resolve) => {
    if (!image) return resolve(0);
    const photo = new Image();
    photo.referrerPolicy = "no-referrer";
    photo.onload = () => resolve(photo.naturalWidth);
    photo.onerror = () => resolve(0);
    setTimeout(() => resolve(0), 3000);
    photo.src = image;
  });

// The first stories with a sharp photo become slides; the rest go underneath.
const fetchNews = async () => {
  const { stories } = await getJson("/api/news");
  const widths = await Promise.all(stories.map(photoWidth));
  const sharp = stories.filter((_, index) => widths[index] >= SHARP);
  const slides = sharp
    .filter((story, index) => sharp.slice(0, index).filter(({ source }) => source === story.source).length < PER_SITE)
    .slice(0, SLIDES);
  const rest = stories.filter((story) => !slides.includes(story));
  return { slides, rest, all: stories };
};

const StoryLink = ({ story, children, ...props }) => (
  <a href={story.url} target="_blank" rel="noreferrer" {...props}>
    {children}
  </a>
);

const Byline = ({ story }) => (
  <span className="np-by">
    <span>{story.source}</span> · {timeAgo(story.published)}
  </span>
);

// The home page's slideshow, with stories.
const Slideshow = ({ slides }) => {
  // The last photo stays underneath while the next one slides over it.
  const [{ current, last }, setSlide] = useState({ current: 0, last: 0 });
  const show = (index) => setSlide((slide) => ({ current: index, last: slide.current }));
  const story = slides[current];

  useEffect(() => {
    if (slides.length < 2) return;
    const advance = setTimeout(() => show((current + 1) % slides.length), 10000);
    return () => clearTimeout(advance);
  }, [current, slides.length]);

  return (
    <div className="ap-main hp-hero np-hero">
      <div className="ap-info">
        <div key={story.id} className="hp-current">
          <p className="ap-kind">
            <span className="txtx1 is-plain">Hip hop news</span> {current + 1}/{slides.length}
          </p>
          <h2 className={`ap-title ${story.title.length > 60 ? "is-long" : "is-medium"}`}>{story.title}</h2>
          <Byline story={story} />
          {story.description && <p className="np-text">{story.description}</p>}
          <div className="ap-links">
            <StoryLink story={story}>
              <span>read the story</span>
              <Arrow />
            </StoryLink>
          </div>
        </div>

        {slides.length > 1 && (
          <section className="hp-next">
            <div key={current} className="hp-progress" />
            <h2>Up next:</h2>
            <ol>
              {[1, 2, 3].slice(0, slides.length - 1).map((step) => {
                const index = (current + step) % slides.length;
                const item = slides[index];
                return (
                  <li key={item.id}>
                    <button type="button" onClick={() => show(index)}>
                      <img src={item.image} alt="" width="60" height="60" referrerPolicy="no-referrer" />
                      <span>
                        <span className="hp-name">{item.title}</span>
                        <Byline story={item} />
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </section>
        )}
      </div>

      <div className="ap-cover">
        <StoryLink story={story} className="hp-slides" aria-label={story.title}>
          <img src={slides[last].image} alt="" referrerPolicy="no-referrer" />
          <img key={story.id} className="hp-slide" src={story.image} alt="" referrerPolicy="no-referrer" />
        </StoryLink>
      </div>
    </div>
  );
};

// Headlines gliding by in big type. The second copy makes the loop seamless.
const Ticker = ({ stories }) => (
  <div className="np-ticker" aria-hidden="true">
    <div style={{ animationDuration: `${stories.length * 9}s` }}>
      {[0, 1].map((copy) => (
        <p key={copy}>
          {stories.map((story) => (
            <span key={story.id}>
              {story.title} <span className="txtx1 is-plain">/</span>
            </span>
          ))}
        </p>
      ))}
    </div>
  </div>
);

const SectionHeading = ({ title, count }) => (
  <div className="np-top">
    <h2>{title}</h2>
    <span>{String(count).padStart(2, "0")}</span>
  </div>
);

const PhotoCard = ({ story, onFail }) => (
  <li>
    <StoryLink story={story}>
      <Byline story={story} />
      <span className="np-picture">
        <img
          src={story.image}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          onLoad={({ currentTarget }) => currentTarget.naturalWidth < 50 && onFail()}
          onError={onFail}
        />
      </span>
      <span className="np-title">{story.title}</span>
      <span className="np-more">read <Arrow /></span>
    </StoryLink>
  </li>
);

export default function NewsPage() {
  const { data, error } = useQuery({ queryKey: ["news"], queryFn: fetchNews, staleTime: 10 * 60 * 1000 });
  const [failed, setFailed] = useState([]); // Stories whose photo didn't load

  let content;
  if (!data?.all.length) {
    content = (
      <p className="ap-message" role={error ? "alert" : "status"}>
        {error ? "Couldn't load the news. Please try again later." : data ? "No hip hop news right now." : "Loading…"}
      </p>
    );
  } else {
    const { slides, rest, all } = data;
    const hasPhoto = ({ id, image }) => image && !failed.includes(id);
    // Only full rows of cards; stories left over join the headlines.
    const withPhoto = rest.filter(hasPhoto);
    const photos = withPhoto.slice(0, withPhoto.length < ROW ? ROW : withPhoto.length - (withPhoto.length % ROW));
    const headlines = rest.filter((story) => !photos.includes(story));
    content = (
      <>
        {slides.length > 0 && <Slideshow slides={slides} />}
        <Ticker stories={all.slice(0, 8)} />
        {photos.length > 0 && (
          <section className="np-section">
            <SectionHeading title="More stories" count={photos.length} />
            <ul className="np-grid">
              {photos.map((story) => (
                <PhotoCard key={story.id} story={story} onFail={() => setFailed((ids) => [...ids, story.id])} />
              ))}
            </ul>
          </section>
        )}
        {headlines.length > 0 && (
          <section className="np-section">
            <SectionHeading title="Headlines" count={headlines.length} />
            <ol className="np-headlines">
              {headlines.map((story, index) => (
                <li key={story.id}>
                  <StoryLink story={story}>
                    <span className="ap-number">{String(index + 1).padStart(2, "0")}</span>
                    <span className="np-title">{story.title}</span>
                    <Byline story={story} />
                    <Arrow />
                  </StoryLink>
                </li>
              ))}
            </ol>
          </section>
        )}
      </>
    );
  }

  return (
    <div className="ap hp np">
      <main>
        <h1 className="np-heading">Hip hop news</h1>
        {content}
      </main>
      <footer className="ap-footer">
        <a className="np-credit" href="https://currentsapi.services/" target="_blank" rel="noreferrer">
          Powered by Currents News API
        </a>
        <br />
        © 2025 Mufugi LLC. All rights reserved.
      </footer>
      <MenuBar />
    </div>
  );
}
