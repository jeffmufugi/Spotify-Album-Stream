import { useNavigate, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import axios from "axios";
import MenuBar from "./Menu";
import albuming from "./assets/art.svg";
import sp from "./assets/sp.svg";
import ClimbingBoxLoader from "react-spinners/HashLoader";
import { motion} from "framer-motion";
import gsap from "gsap"; 
import { useRef,useEffect,useState } from "react";

export default function ArtistPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const artistId = new URLSearchParams(location.search).get("id");

    const textRef = useRef(null);
    const textRef1 = useRef(null);
    const textRef2 = useRef(null);
    const textRef3 = useRef(null);
    const textRef4 = useRef(null);
    const textRef5 = useRef(null);
    const textRef6 = useRef(null);
    const textRef7 = useRef(null);

  // ⚡ React Query for fetching artist overview
  const { data: artistData, error, isLoading } = useQuery({
    queryKey: ["artistOverview", artistId],
    queryFn: async () => {
    //  const response = await axios.get(`http://localhost:4000/api/artistoverview?id=${artistId}`,`http://3.144.97.232/api/artistoverview?id=${artistId}`);
      const response = await axios.get(`https://streamcount.xyz/api/artistoverview?id=${artistId}`);
      const data = response.data.data;

      return {
        name: data.artist.profile.name,
        id: data.artist.id,
        monthlyListeners: data.artist.stats.monthlyListeners,
        topTracks: (data.artist.discography.topTracks?.items || []).map((item) => ({
          id: item.track?.id,
          name: item.track?.name,
          collaborators: item.track?.artists?.items
            .filter((artist) => artist.profile.name !== data.artist.profile.name)
            .map((artist) => artist.profile.name)
            .join(", "),
          image: item.track?.album?.coverArt?.sources?.[0]?.url || albuming,
          streams: parseInt(item.track?.playcount || "0", 10),
          duration: item.track?.duration?.totalMilliseconds,
          explicit: item.track?.contentRating?.label === "EXPLICIT",
        })),
        albums: data.artist.discography.albums.items.map((album) => {
          const release = album.releases.items[0];
          return {
            id: release.id,
            name: release.name,
            image: release.coverArt.sources[0]?.url,
            year: release.date.year,
            totalTracks: release.tracks.totalCount,
          };
        }),
        headerImage: data.artist.visuals.headerImage?.sources?.[0]?.url,
        avatarImage: data.artist.visuals.avatarImage?.sources?.[2]?.url,
        shareUrl: data.artist.sharingInfo.shareUrl,
      };
    },
    enabled: !!artistId, // ✅ Only runs if artistId exists
  });

  useEffect(() => {
    if (!isLoading && textRef.current && textRef1.current && textRef2.current && textRef3.current && textRef4.current && textRef5.current && textRef6.current && textRef7.current) {
      gsap.fromTo(textRef.current, { x: -80, opacity: 0 }, { x: 0, duration: 1, ease: "power3.out", opacity: 1, delay: 0.3 });
      gsap.fromTo(textRef1.current, { x: -80, opacity: 0 }, { x: 0, duration: 1, ease: "power3.out", opacity: 1, delay: 0.5 });
      gsap.fromTo(textRef2.current, { x: -80, opacity: 0 }, { x: 0, duration: 1, ease: "power3.out", opacity: 1, delay: 0.5 });
      gsap.fromTo(textRef5.current, { x: -80, opacity: 0 }, { x: 0, duration: 1, ease: "power3.out", opacity: 1, delay: 0.5 });
      gsap.fromTo(textRef3.current, { x: -80, opacity: 0 }, { x: 0, duration: 1, ease: "power3.out", opacity: 1, delay: 0.5 });
      gsap.fromTo(textRef4.current, { x: -80, opacity: 0 }, { x: 0, duration: 1, ease: "power3.out", opacity: 1, delay: 0.7 });
      gsap.fromTo(textRef6.current, { x: -80, opacity: 0 }, { x: 0, duration: 1, ease: "power3.out", opacity: 1, delay: 0.7 });
      gsap.fromTo(textRef7.current, { x: -80, opacity: 0 }, { x: 0, duration: 1, ease: "power3.out", opacity: 1, delay: 0.7 });
    }
  }, [isLoading]);
  const handleAlbumClick = (albumId) => {
    navigate(`/album?id=${albumId}`);
  };

  if (error) return <div>Error: {error.message}</div>;

  if (isLoading || !artistData) {
    return (
      <div style={{ backgroundColor: "#f2f2f2", height: "100%", width: "100vw", display: "flex", justifyContent: "center", alignItems: "center", zIndex: "100", position: "absolute" }}>
        <ClimbingBoxLoader color="#464646" size={60} loading speedMultiplier={1} />
      </div>
    );
  }

  const { name, avatarImage, monthlyListeners, topTracks, albums } = artistData;

  return (
    <div className="Artist-Page">
      <div className="top-header-art">
        <div className="left-artist-img" >
          <img
          src={avatarImage} alt={name} style={{ borderRadius: "100%" }} ref={textRef}/>
        </div>
        <div className="right-artist-details">
          <div className="artist-title-top"
                                               >
            <h1 ref={textRef1}>{name.toUpperCase()}</h1>
          </div>
          <div className="artist-streams-bottom">
            <h2 ref={textRef2}>MONTHLY LISTENERS</h2>
            <h3

              ref={textRef3}
            >{monthlyListeners.toLocaleString()}</h3>
          </div>
          <div className="select-count-options1">
            <img src={sp} alt="Spotify" ref={textRef5}/>
          </div>
        </div>
      </div>

      <div className="bottom-artist-page" ref={textRef4}>
        <div style={{ flexDirection: "column" }}
        >
          <h1 >TOP SONGS</h1>
          <div className="artist-song-list" ref={textRef6}>
            {topTracks.map((single) => (
              <div key={single.id} className="song-list">
                <div className="song-img">
                  <img src={single.image} alt={single.name} />
                </div>
                <div className="song-name">{single.name}</div>
                <div className="song-streams">{single.streams.toLocaleString()}</div>
              </div>
            ))}
          </div>
        </div>

        <div style={{ flexDirection: "column" }}
       ref={textRef7} >
          <h1>ALBUMS</h1>
          <div className="artist-album-list">
            {albums &&
              albums.map((album) => (
                <div className="album-list" key={album.id}>
                  <div className="album-img">
                    <img src={album.image} alt={album.name} onClick={() => handleAlbumClick(album.id)} />
                  </div>
                  <div className="album-name">{album.name}</div>
                </div>
              ))}
          </div>
        </div>
      </div>
      <div className="homellc" style={{marginTop:"5vw"}}>
          <p style={{textAlign:"center",color:"grey"}}>
            Thank you for visiting. <br />
          © 2025 Mufugi LLC. All rights reserved.
          </p>
        </div>
      <MenuBar />
    </div>
  );
}
