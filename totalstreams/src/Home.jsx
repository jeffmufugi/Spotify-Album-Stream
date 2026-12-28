import React from "react";
import MenuBar from "./Menu";
import sp from "./assets/sp.png";
import a1 from "./assets/albumimg/ken.webp";
import a2 from "./assets/albumimg/drake.jpg";
import a3 from "./assets/albumimg/doechii.webp";
import a5 from "./assets/albumimg/ariana.png";
import a6 from "./assets/albumimg/rose.webp";
import a7 from "./assets/albumimg/gaga.jpeg";
import a8 from "./assets/albumimg/chap.jpeg";
import a9 from "./assets/albumimg/bill.jpeg";
import a10 from "./assets/albumimg/sza.jpeg";
import a11 from "./assets/albumimg/tyler.jpg";
import vd from "./assets/video/streamshome1.mp4";
import bg from "./assets/video/bg1.mp4";
import bg1 from "./assets/video/bg3.mp4";
import LocomotiveScroll from "locomotive-scroll";
import "locomotive-scroll/dist/locomotive-scroll.css";
//up for first header bottom for floating albums
import ah from "./assets/albimgs/ah.jpg";
import bb from "./assets/albimgs/bb.jpeg";
import or from "./assets/albimgs/or.webp";
import sb1 from "./assets/albimgs/sb1.webp";
import es from "./assets/albimgs/es.webp";
import xx from "./assets/albimgs/xx.jpg";
import ts from "./assets/albimgs/ts.jpeg";
import tsc from "./assets/albimgs/tsc.jpg";
import bbb from "./assets/albimgs/bbb.webp";
import jb from "./assets/albimgs/jb.webp";
import kl from "./assets/albimgs/kl.jpeg";
import tent from "./assets/albimgs/tent.jpg";
import fl from "./assets/albimgs/fl.jpeg";
import dr from "./assets/albimgs/dr.jpg";
import ad from "./assets/albimgs/ad.webp";
import trv from "./assets/albimgs/trv.webp";
import { motion, useScroll, useTransform } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { useState, useEffect, useRef } from "react";
import axios from "axios";
import ClimbingBoxLoader from "react-spinners/HashLoader";
import { useQuery } from "@tanstack/react-query";
import gsap from "gsap";
// Fetch Functions
const fetchTopAlbums = async () => {
  const response = await axios.get("/api/topalbums");
  return response.data.items.map((item) => ({
    id: item.track.album.id,
    name: item.track.album.name,
    image: item.track.album.images[0].url,
    artist: item.track.album.artists?.[0]?.name,
    albumId: item.track.album.id,
  }));
};

const fetchTopSongs = async () => {
  const response = await axios.get("/api/topsongs");
  return response.data.items.map((item) => ({
    id: item.track.id, // Changed from item.track.album.id to item.track.id
    albumId: item.track.album.id,
    name: item.track.name,
    image: item.track.album.images[0].url,
  }));
};

const fetchNewMusic = async () => {
  const response = await axios.get("/api/newmusic");
  return (
    response.data.items
      ?.filter((item) => item.track && item.track.album)
      .map((item) => ({
        id: item.track.id, // Changed from item.track.album.id to item.track.id
        albumId: item.track.album.id,
        name: item.track.name,
        image: item.track.album.images?.[0]?.url || "default-image-url",
      })) || []
  );
};

const albumFiles = [
  { name: ah, left: "-1.5vw", top: "8vw", width: "12vw", height: "12vw" },
  { name: bb, left: "13vw", top: "1vw", width: "17vw", height: "17vw" },
  { name: or, left: "43.3vw", top: "3vw", width: "13vw", height: "13vw" },
  { name: sb1, left: "65.8vw", top: "1.5vw", width: "20vw", height: "20vw" },

  { name: es, left: "4.9vw", top: "17vw", width: "16vw", height: "16vw" },
  { name: xx, left: "32.9vw", top: "7vw", width: "10vw", height: "10vw" },
  { name: ts, left: "36.3vw", top: "27.5vw", width: "9vw", height: "9vw" },
  { name: tsc, left: "57vw", top: "14vw", width: "9vw", height: "9vw" },

  { name: bbb, left: "7.8vw", top: "28vw", width: "11vw", height: "11vw" },
  { name: jb, left: "20.7vw", top: "36vw", width: "15vw", height: "15vw" },
  { name: kl, left: "36.7vw", top: "43vw", width: "13vw", height: "13vw" },
  { name: tent, left: "59.9vw", top: "36vw", width: "10vw", height: "10vw" },

  { name: fl, left: "0.8vw", top: "33vw", width: "14vw", height: "14vw" },
  { name: dr, left: "22.5vw", top: "28vw", width: "14vw", height: "14vw" },
  { name: ad, left: "45.2vw", top: "6z3vw", width: "16vw", height: "16vw" },
  { name: trv, left: "65.4vw", top: "28vw", width: "10vw", height: "10vw" },
];

// Component
export default function HomePage() {
  const textRef = useRef(null);
  const textRef1 = useRef(null);
  const textRef2 = useRef(null);
  const textRef3 = useRef(null);
  const textRef4 = useRef(null);
  const textRef5 = useRef(null);
  const textRef6 = useRef(null);
  const textRef7 = useRef(null);
  const textRef8 = useRef(null);
  const textRef9 = useRef(null);
  const textRef10 = useRef(null);

  const containerRef = useRef(null);

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start start", "end end"],
  });
  const scale = useTransform(
    scrollYProgress,
    [0, 0.1, 0.25, 0.75, 0.9, 1],
    [0.6, 0.85, 1.12, 1.12, 0.85, 0.6]
  );

  const opacity = useTransform(
    scrollYProgress,
    [0, 0.1, 0.25, 0.75, 0.9, 1],
    [0, 0.4, 1, 1, 0.4, 0]
  );

  let slider = [
    {
      artistName: "Drake & PARTYNEXTDOOR",
      albumName: "$ome $exy $ongs 4 U",
      albumImg: a2,
      albumId: "6Rl6YoCarF2GHPSQmmFjuR",
    },
    {
      artistName: "Kendrick Lamar",
      albumName: "GNX",
      albumImg: a1,
      albumId: "0hvT3yIEysuuvkK73vgdcW",
    },
    {
      artistName: "Billie Eilish",
      albumName: "HIT ME HARD AND SOFT",
      albumImg: a9,
      albumId: "7aJuG4TFXa2hmE4z1yxc3n",
    },
    {
      artistName: "SZA",
      albumName: "SOS",
      albumImg: a10,
      albumId: "07w0rG5TETcyihsEIZR3qG",
    },
    {
      artistName: "Tyler, The Creator",
      albumName: "CHROMAKOPIA",
      albumImg: a11,
      albumId: "0U28P0QVB1QRxpqp5IHOlH",
    },
    {
      artistName: "Doechii",
      albumName: "Alligator Bites Never Heal",
      albumImg: a3,
      albumId: "4E2rKHVDssGJm2SCDOMMJB",
    },
    {
      artistName: "Ariana Grande",
      albumName: "eternal sunshine deluxe: brighter days ahead",
      albumImg: a5,
      albumId: "6cbwstHlsAIIWurIIXXBPd",
    },
    {
      artistName: "Rosé",
      albumName: "rosie",
      albumImg: a6,
      albumId: "7kFyd5oyJdVX2pIi6P4iHE",
    },
    {
      artistName: "Lady Gaga",
      albumName: "Mayhem",
      albumImg: a7,
      albumId: "2MHUaRi9OCyTN02SoyRRBJ",
    },
    {
      artistName: "Chappell Roan",
      albumName: "The Rise and Fall of a Midwest Princess",
      albumImg: a8,
      albumId: "0EiI8ylL0FmWWpgHVTsZjZ",
    },
  ];

  const navigate = useNavigate();

  // React Query for fetching data
  const { data: topAlbums = [], isLoading: albumsLoading, isError: albumsFailed } = useQuery({
    queryKey: ["topAlbums"],
    queryFn: fetchTopAlbums,
  });

  const [currentIndex, setCurrentIndex] = useState(0);

  // Auto-rotate carousel every 5 seconds
  useEffect(() => {
    if (!slider || slider.length === 0) return;

    const interval = setInterval(() => {
      setCurrentIndex((prevIndex) => (prevIndex + 1) % slider.length);
    }, 10000);

    // Clean up interval on component unmount
    return () => clearInterval(interval);
  }, [slider]);

  const { data: topSongs = [], isLoading: songsLoading, isError: songsFailed } = useQuery({
    queryKey: ["topSongs"],
    queryFn: fetchTopSongs,
  });

  const { data: newMusic = [], isLoading: newMusicLoading, isError: newMusicFailed } = useQuery({
    queryKey: ["newMusic"],
    queryFn: fetchNewMusic,
  });

  useEffect(() => {
    if (
      !albumsLoading &&
      !songsLoading &&
      !newMusicLoading &&
      textRef.current &&
      textRef1.current &&
      textRef2.current &&
      textRef3.current &&
      textRef4.current &&
      textRef5.current &&
      textRef6.current &&
      textRef7.current &&
      textRef8.current &&
      textRef9.current &&
      textRef10.current
    ) {
      gsap.fromTo(
        textRef.current,
        { x: 80, opacity: 0 },
        { x: 0, duration: 1, ease: "power3.out", opacity: 1, delay: 0.8 }
      );
      gsap.fromTo(
        textRef1.current,
        { x: -80, opacity: 0 },
        { x: 0, duration: 1, ease: "power3.out", opacity: 1, delay: 0.5 }
      );
      gsap.fromTo(
        textRef2.current,
        { x: -80, opacity: 0 },
        { x: 0, duration: 1, ease: "power3.out", opacity: 1, delay: 0.5 }
      );
      gsap.fromTo(
        textRef3.current,
        { x: -80, opacity: 0 },
        { x: 0, duration: 1, ease: "power3.out", opacity: 1, delay: 0.5 }
      );
      gsap.fromTo(
        textRef4.current,
        { y: -40, opacity: 0 },
        { y: 0, duration: 0.5, ease: "power3.out", opacity: 1, delay: 0.3 }
      );
      gsap.fromTo(
        textRef5.current,
        { x: 80, opacity: 0 },
        { x: 0, duration: 1, ease: "power3.out", opacity: 1, delay: 0.8 }
      );
      gsap.fromTo(
        textRef6.current,
        { y: 20, opacity: 0 },
        { y: 0, duration: 0.7, ease: "power3.out", opacity: 1 }
      );
      gsap.fromTo(
        textRef7.current,
        { x: 80, opacity: 0 },
        { x: 0, duration: 1, ease: "power3.out", opacity: 1, delay: 0.8 }
      );
      gsap.fromTo(
        textRef8.current,
        { x: 80, opacity: 0 },
        { x: 0, duration: 1, ease: "power3.out", opacity: 1, delay: 0.8 }
      );
      gsap.fromTo(
        textRef9.current,
        { x: 80, opacity: 0 },
        { x: 0, duration: 1, ease: "power3.out", opacity: 1, delay: 0.8 }
      );
      gsap.fromTo(
        textRef10.current,
        { x: 80, opacity: 0 },
        { x: 0, duration: 1, ease: "power3.out", opacity: 1, delay: 0.8 }
      );
    }
  }, [albumsLoading, songsLoading, newMusicLoading]);

  const scrollRef = useRef(null);
  const scrollInstance = useRef(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollInstance.current = new LocomotiveScroll({
        el: scrollRef.current,
        smooth: true,
        direction: "vertical",
        multiplier: 0.4,
      });

      return () => {
        if (scrollInstance.current) {
          scrollInstance.current.destroy();
        }
      };
    }
  }, []);

  const handleAlbumClick = (albumId) => {
    navigate(`/album?id=${albumId}`);
  };

  // Handle loading state
  if (albumsLoading || songsLoading || newMusicLoading) {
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
        <ClimbingBoxLoader
          color="#464646"
          size={60}
          loading
          speedMultiplier={1}
        />
      </div>
    );
  }

  return (
    <>
      <div className="homepage">
        {slider && slider.length > 0 && (
          <div className="top-homepage1">
            <img
              className="img1"
              src={slider[currentIndex].albumImg}
              onClick={() => handleAlbumClick(slider[currentIndex].albumId)}
              alt=""
              ref={textRef6}
            />
            <div className="head">
              <p ref={textRef1}>
                {slider[currentIndex].artistName || "ARTIST"}
              </p>
              <p ref={textRef2}>{slider[currentIndex].albumName}</p>
            </div>
            <div className="spotify-head">
              <img src={sp} ref={textRef7} alt="" />
            </div>

            <div className="mid-text">
              <p ref={textRef} className="txtx">
                VIEW THE TOTAL
                <br />
                STREAMS OF
                <br />
                YOUR FAVORITE <br />
                SONGS & ALBUMS.
              </p>
            </div>
          </div>
        )}

        <div className="main-contents-home">
          {(albumsFailed || songsFailed || newMusicFailed) && (
            <p style={{ textAlign: "center", color: "grey" }}>
              Some charts couldn't be loaded. Please try again later.
            </p>
          )}
          <div className="top-homepage">
            <div className="title-hp">
              <h1 ref={textRef3}>NEW POPULAR SONGS</h1>
            </div>
            <div ref={textRef4} className="main-hp">
              {newMusic.map((song) => (
                <div
                  key={`newMusic-${song.id}`}
                  className="alb-list"
                  onClick={() => handleAlbumClick(song.albumId)}
                >
                  <div className="alb-img">
                    <img src={song.image} />
                  </div>
                  <div className="alb-name">{song.name}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="bottom-homepage">
            <div className="title-hp">
              <h1 ref={textRef5}>TOP ALBUMS</h1>
            </div>
            <div className="main-hp" ref={textRef8}>
              {topAlbums.map((album) => (
                <div
                  key={`album-${album.id}`}
                  className="artist-list"
                  onClick={() => handleAlbumClick(album.id)}
                >
                  <div className="artist-img">
                    <img src={album.image} />
                  </div>
                  <div className="artist-name">{album.name}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="bottom-homepage">
            <div className="title-hp">
              <h1>TOP SONGS</h1>
            </div>
            <div className="main-hp" ref={textRef9}>
              {topSongs.map((song) => (
                <div
                  key={`topSong-${song.id}`}
                  className="artist-list"
                  onClick={() => handleAlbumClick(song.albumId)}
                >
                  <div className="artist-img">
                    <img src={song.image} />
                  </div>
                  <div className="artist-name">{song.name}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <section
          className="video"
          ref={containerRef}
          style={{
            width: "100vw",
            marginTop: "1vw",
            marginBottom: "1vw",
            height: "100%",
            position: "relative",
          }}
        >
          <video
            style={{
              // position: "sticky",
              top: 0,
              width: "100vw",
              height: "70vh",
              objectFit: "cover",
              // filter: "contrast(90%) grayscale(90%)",
              zIndex: 4,
              backgroundColor: "black",
            }}
            autoPlay
            loop
            playsInline
            muted
          >
            <source src={vd} />
            Your browser does not support the video tag.
          </video>
          <p className="vid-text2">
            access the top music
            <br />
            which brings millions
            <br />
            of people together.
          </p>
        </section>

        <div
          ref={textRef10}
          className="albfloat"
          style={{
            width: "77vw",
            height: "45vw",
            backgroundColor: "#E9E9EB",
            borderRadius: "2vw",
            alignSelf: "center",
            marginTop: "2vw",
            marginBottom: "2vw",
            position: "relative",
            overflow: "hidden",
          }}
        >
          {albumFiles.map((file, index) => (
            <React.Fragment key={index}>
              <motion.img
                src={file.name}
                alt={`album-${index}`}
                style={{
                  position: "absolute",
                  width: file.width,
                  height: file.height,
                  objectFit: "cover",
                  borderRadius: "0.8vw",
                  left: file.left,
                  top: file.top,
                  boxShadow: "0 4px 8px rgba(0,0,0,0.1)",
                }}
                initial={{ y: 0 }}
                animate={{ y: "-100vh" }}
                transition={{
                  duration: 80,
                  ease: "linear",
                  repeat: Infinity,
                  repeatType: "loop",
                }}
              />

              <motion.img
                src={file.name}
                alt={`album-${index}-clone`}
                style={{
                  position: "absolute",
                  width: file.width,
                  height: file.height,
                  objectFit: "cover",
                  borderRadius: "0.8vw",
                  left: file.left,
                  top: file.top,
                  boxShadow: "0 4px 8px rgba(0,0,0,0.1)",
                }}
                initial={{ y: "100vh" }}
                animate={{ y: 0 }}
                transition={{
                  duration: 80,
                  ease: "linear",
                  repeat: Infinity,
                  repeatType: "loop",
                }}
              />
            </React.Fragment>
          ))}

          <p className="vid-text1" style={{ zIndex: 2 }}>
            view the streams
            <br />
            of your favorite albums
          </p>
        </div>

        <div className="homellc">
          <p style={{ textAlign: "center", color: "grey" }}>
            Thank you for visiting. <br />© 2025 Mufugi LLC. All rights
            reserved.
          </p>
        </div>

        <MenuBar />
      </div>
    </>
  );
}
