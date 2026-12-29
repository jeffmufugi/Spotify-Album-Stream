import { useEffect, useRef } from "react";

// Downloads and plays the video only while it is near the screen.
export default function LazyVideo(props) {
  const ref = useRef(null);

  useEffect(() => {
    const video = ref.current;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) video.play().catch(() => {});
        else video.pause();
      },
      { rootMargin: "300px" }
    );
    observer.observe(video);
    return () => observer.disconnect();
  }, []);

  return <video ref={ref} preload="none" loop playsInline muted {...props} />;
}
