import React, { useState, useRef, useEffect } from "react";
import MenuBar from "./Menu";
import sp from "./assets/sp.png";
import { useLocation } from "react-router-dom";
import { getJson, largeCover } from "./api";
import ClimbingBoxLoader from "react-spinners/HashLoader";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import gsap from "gsap"; 

const fetchAlbum = async ({ queryKey }) => {
  const [, albumId] = queryKey;
  const response = await getJson(`/api/album?id=${albumId}`);
  const tracksData = response.data.album.tracks.items.map((item) => ({
    id: item.uid,
    name: item.track.name,
    duration: item.track.duration.totalMilliseconds,
    streams: item.track.playcount,
    trackNumber: item.track.trackNumber,
    explicit: item.track.contentRating.label === "EXPLICIT",
    artists: item.track.artists.items[0]?.profile.name,
    artistId: item.track.artists.items[0]?.uri.split("artist:")[1],
    url: item.track.uri.split("track:")[1],
  }));
  const totalPlaycount = tracksData.reduce((sum, track) => sum + parseInt(track.streams), 0);
  return { tracksData, totalPlaycount };
};

const fetchAlbumMeta = async ({ queryKey }) => {
  const [, albumId] = queryKey;
  const response = await getJson(`/api/albummeta?id=${albumId}`);
  
  return {
    name: response.data.album.name,
    image: response.data.album.coverArt.sources[2].url,
  };
};

export default function AlbumPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const albumId = new URLSearchParams(location.search).get("id");

  const textRef = useRef(null);
  const textRef1 = useRef(null);
  const textRef2 = useRef(null);
  const textRef3 = useRef(null);
  const textRef4 = useRef(null);
  const textRef5 = useRef(null);
  const textRef6 = useRef(null);

  const {
    data: albumData,
    isLoading: albumLoading,
    error: albumError,
  } = useQuery({
    queryKey: ["album", albumId],
    queryFn: fetchAlbum,
    enabled: !!albumId,
  });

  // Links from other pages already know the name and cover; only direct visits fetch them.
  const known = location.state?.name && location.state?.image;
  const {
    data: fetchedMeta,
    isLoading: metaLoading,
    error: metaError,
  } = useQuery({
    queryKey: ["albumMeta", albumId],
    queryFn: fetchAlbumMeta,
    enabled: !!albumId && !known,
  });
  const albumMeta = known
    ? { name: location.state.name, image: largeCover(location.state.image) }
    : fetchedMeta;

  useEffect(() => {
    if (!albumLoading && !metaLoading && textRef.current && textRef1.current && textRef2.current && textRef3.current  && textRef4.current && textRef5.current && textRef6.current) {
      gsap.fromTo(textRef.current, { x: -80, opacity: 0 }, { x: 0, duration: 1, ease: "power3.out", opacity: 1, delay: 0.3 });
      gsap.fromTo(textRef1.current, { x: -80, opacity: 0 }, { x: 0, duration: 1, ease: "power3.out", opacity: 1, delay: 0.5 });
      gsap.fromTo(textRef2.current, { x: -80, opacity: 0 }, { x: 0, duration: 1, ease: "power3.out", opacity: 1, delay: 0.5 });
      gsap.fromTo(textRef5.current, { x: -80, opacity: 0 }, { x: 0, duration: 1, ease: "power3.out", opacity: 1, delay: 0.5 });
      gsap.fromTo(textRef3.current, { x: -80, opacity: 0 }, { x: 0, duration: 1, ease: "power3.out", opacity: 1, delay: 0.5 });
      gsap.fromTo(textRef4.current, { x: -80, opacity: 0 }, { x: 0, duration: 1, ease: "power3.out", opacity: 1, delay: 0.7 });
      gsap.fromTo(textRef6.current, { x: -80, opacity: 0 }, { x: 0, duration: 1, ease: "power3.out", opacity: 1, delay: 0.7 });
    }
  }, [albumLoading, metaLoading]);


  if (albumLoading || metaLoading) {
    return (
      <div
        style={{
          backgroundColor: "#f2f2f2",
          height: "100%",
          width: "100vw",
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          zIndex: "100",
          position: "absolute",
        }}
      >
        <ClimbingBoxLoader color="#464646" size={60} loading speedMultiplier={1} />
      </div>
    );
  }

  if (albumError || metaError) {
    return <div>Error fetching album data. Please try again.</div>;
  }

  const handleSongClick = (trackId) => {
    window.open(`https://open.spotify.com/track/${trackId}`, "_blank");
  };

  const handleClick = (Id) => {
    navigate(`/artistinfo?id=${Id}`);
  };

  return (
    <div className="Album-Page">
      <div className="top-header-ap">
        <div className="left-album-img">
          <img ref={textRef} src={albumMeta?.image} alt="" />
        </div>
        <div className="right-album-details">
          <div className="title-top">
            <h1 ref={textRef1}>{albumMeta?.name}</h1>
          </div>
          <div className="streams-bottom">
            <h2 ref={textRef2}>TOTAL<br />STREAMS</h2>
            <h3 ref={textRef3}>{albumData?.totalPlaycount.toLocaleString()}</h3>
          </div>
          <div className="select-count-options">
            <p onClick={() => handleClick(albumData?.tracksData[0].artistId)} className="txtx1" ref={textRef5}>
              {albumData?.tracksData[0].artists}
            </p>
            <img src={sp} alt="" ref={textRef6}/>
          </div>
        </div>
      </div>
      <div className="bottom-main-tl" style={{ display: "flex", flexDirection: "column" }} ref={textRef4}>
        <div className="tl-title">
          <h1>TRACK LIST</h1>
        </div>
        <div className="tracks-list" style={{ display: "flex", flex: 0.9 }}>
          <div className="tracks">
            {albumData?.tracksData.map((track, index) => (
              <div key={track.id} className="song-info" onClick={() => handleSongClick(track.url)}>
                <div className="song-tl">{index + 1}.</div>
                <div className="title-tl">{track.name}</div>
                <div className="streams-tl">{parseInt(track.streams).toLocaleString()}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="homellc" style={{ marginTop: "5vw" }}>
        <p style={{ textAlign: "center", color: "grey" }}>
          Thank you for visiting. <br />
          © 2025 Mufugi LLC. All rights reserved.
        </p>
      </div>
      <MenuBar />
    </div>
  );
}
