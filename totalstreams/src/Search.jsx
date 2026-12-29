
import React, { useContext, useState, useEffect } from 'react';
import rec from "./assets/Search.svg"; 
import rec1 from "./assets/artist.png";
import MenuBar from './Menu';
import { useNavigate } from "react-router-dom";
export default function SearchPage(){
   

    const [searchFilter,setSearchFilter]=useState(true)
    const [search, setSearch] = useState("");
    const [artistResults,setArtistResults] = useState([]);
    const [albumResults,setAlbumResults] = useState([]);
    const [error, setError] = useState("");
    const navigate = useNavigate();

    const changeFilter = (value) => {
      // Only update state if the new value is different from the current one
      if (value !== searchFilter) {
        setSearchFilter(value);
      }
    };
    const query = search.trim().toLowerCase();

    // Search once typing pauses, and drop answers to older searches.
    // Each search uses one of the monthly RapidAPI requests.
    useEffect(() => {
      setError("");
      if (!query) {
        setArtistResults([]);
        setAlbumResults([]);
        return;
      }

      const controller = new AbortController();
      const timer = setTimeout(async () => {
        try {
          const response = await fetch(`/api/search?q=${encodeURIComponent(query)}`, {
            signal: controller.signal,
          });
          if (!response.ok) {
            throw new Error(`HTTP error! Status: ${response.status}`);
          }
          const data = await response.json();

          setArtistResults(data.artists?.items.map(item => ({
            name: item.data.profile.name,
            image: item.data.visuals?.avatarImage?.sources?.[0]?.url || "default_image_url",
            id: item.data.uri.split(":").pop()
          })) || []);
          setAlbumResults(data.albums?.items.map(item => ({
            name: item.data.name,
            image: item.data.coverArt?.sources?.[0]?.url || "default_image_url",
            id: item.data.uri.split(":").pop()
          })) || []);
        } catch {
          if (controller.signal.aborted) return;
          setError("Search isn't working right now. Please try again later.");
          setArtistResults([]);
          setAlbumResults([]);
        }
      }, 600);

      return () => {
        clearTimeout(timer);
        controller.abort();
      };
    }, [query]);

    const results = searchFilter ? artistResults : albumResults;

    const handleClick = ({ id: Id, name, image }) => {
      if(searchFilter == true){
        navigate(`/artistinfo?id=${Id}`)
      }
      else {navigate(`/album?id=${Id}`, { state: { name, image } });}
    };
  
    return (
      <>
      <div className='search-page'>
     
      <div className='search-bar'>
        
        <img 
          src={rec} 
          alt="" 
        />
          
          <input 
            type="text" 
            placeholder='Search'
            value={search}
            onChange={(e)=>setSearch(e.target.value)}
          />
      </div>
      <div className="search-options">
 { searchFilter ? (<div 
    className={`bordered-text ${searchFilter ? 'active' : ''}`}
    style={{ backgroundColor: '#464646', color: '#f2f2f2' }}
    onClick={() => changeFilter(true)}  // 'true' represents "Artist"
  >
    Artist
  </div>):(<div 
    className={`bordered-text ${searchFilter ? 'active' : ''}`}
    onClick={() => changeFilter(true)}  // 'true' represents "Artist"
  >
    Artist
  </div>)}
 
  {searchFilter ? (
  <div
    className="bordered-text"
    onClick={() => changeFilter(false)} // 'false' represents "Album"
  >
    Album
  </div>
) : (
  <div
    className="bordered-text"
    style={{ backgroundColor: '#464646', color: '#f2f2f2' }}
    onClick={() => changeFilter(false)} // 'false' represents "Album"
  >
    Album
  </div>
)}

</div>


        <h1 
        className='txt-res'
        >
          Results
        </h1>
 
        {error && <p>{error}</p>}
        <div className='search-results'>
            {
               results.map((result,id)=>{
                return <div className='results' key={id}  onClick={() => handleClick(result)}>
                <img src={result.image} alt={result.name} className="artist-image" /> 
                <p>{result.name}</p>
              </div>
              })
              
            }
  
         
        </div>
  
  
        
      <MenuBar/>
      <div className='bottom-nav'></div>
  
  
      </div>
      
       
      </>
    )
  


}