const READ_TOKEN = "eyJhbGciOiJIUzI1NiJ9.eyJhdWQiOiI3NDlkNTM2MDQ1Y2YwYTFmZjYwNjBmYzZmZWM4MGQxZSIsIm5iZiI6MTc4NDEwNDk3MC4yNzgsInN1YiI6IjZhNTc0ODBhNWMwZGFjYTY4NDVmMjE4NyIsInNjb3BlcyI6WyJhcGlfcmVhZCJdLCJ2ZXJzaW9uIjoxfQ.9S7__9EyyacpvO7gVEsjb9TOX34BJwso17V69xvAscw";
const BASE_URL = "https://api.themoviedb.org/3";
const IMAGE_BASE = "https://image.tmdb.org/t/p/w500";
const BACKDROP_BASE = "https://image.tmdb.org/t/p/original";

/* LOCAL STORAGE */
let watchlist =
  JSON.parse(localStorage.getItem("veenema_watchlist")) || [];

let likedItems =
  JSON.parse(localStorage.getItem("veenema_likes")) || [];

/* APP VARIABLES */
let currentSlide = 0;
let slideInterval;
let searchRequestNumber = 0;


/*
   This stores the TMDB items currently displayed on the page.

   Instead of putting the whole movie object inside HTML onclick
   attributes, we store it here and use the movie ID.
*/

const mediaCache = new Map();


/*
   This keeps track of the movie/show currently being displayed
   inside the details popup.
*/

let currentDetailsItem = null;


/* =========================================================
   TMDB API OPTIONS
   ========================================================= */

const options = {
  method: "GET",
  headers: {
    accept: "application/json",
    Authorization: `Bearer ${READ_TOKEN}`
  }
};


/* FETCH HELPER */

async function fetchData(endpoint) {
  try {
    const response =
      await fetch(`${BASE_URL}${endpoint}`, options);
    if (!response.ok) {
      console.error(
        "TMDB Error:",
        response.status,
        response.statusText
      );
      return null;
    }

    return await response.json();

  }

  catch (error) {

    console.error(
      "TMDB Fetch Error:",
      error
    );

    return null;

  }

}


/* =========================================================
   INITIALIZE APP
   ========================================================= */

document.addEventListener(
  "DOMContentLoaded",
  function () {

    loadCarousel();

    loadTrending("day");

    loadLatest("movie");

    loadTopRated("movie");

    updateWatchlistCount();

  }
);


/* =========================================================
   DETERMINE MOVIE / TV TYPE
   ========================================================= */

function getMediaType(item) {

  if (!item) {

    return "movie";

  }


  /*
     TMDB search/trending results normally already
     contain media_type.
  */

  if (
    item.media_type === "movie" ||
    item.media_type === "tv"
  ) {

    return item.media_type;

  }


  /*
     TV objects normally have first_air_date.
  */

  if (
    item.first_air_date ||
    item.number_of_seasons !== undefined
  ) {

    return "tv";

  }


  /*
     Otherwise treat it as a movie.
  */

  return "movie";

}


/* =========================================================
   SAVE ITEM TO MEDIA CACHE
   ========================================================= */

function cacheItem(item) {

  if (!item || !item.id) {

    return;

  }


  const mediaType =
    getMediaType(item);


  /*
     Add media_type if it doesn't already exist.
  */

  const cachedItem = {

    ...item,

    media_type: mediaType

  };


  mediaCache.set(
    `${mediaType}-${item.id}`,
    cachedItem
  );


  return cachedItem;

}


/* =========================================================
   GET ITEM FROM CACHE
   ========================================================= */

function getCachedItem(
  id,
  mediaType
) {

  return mediaCache.get(
    `${mediaType}-${id}`
  );

}


/* =========================================================
   CAROUSEL
   ========================================================= */

async function loadCarousel() {

  const data =
    await fetchData(
      "/trending/all/day?language=en-US"
    );


  if (
    !data ||
    !data.results
  ) {

    return;

  }


  const items =
    data.results.slice(0, 10);


  const container =
    document.getElementById(
      "hero-carousel"
    );


  if (!container) {

    return;

  }


  /*
     Cache carousel items too.
  */

  items.forEach(item => {

    cacheItem(item);

  });


  const slidesHTML =
    items.map(
      (item, index) => {

        const title =
          item.title ||
          item.name ||
          "Untitled";


        const backdrop =
          item.backdrop_path ||
          item.poster_path;


        return `

          <div
            class="carousel-slide ${
              index === 0
                ? "active"
                : ""
            }"
            style="background-image: url('${BACKDROP_BASE}${backdrop || ""}')"
          >

            <div class="slide-overlay">

              <h1 class="slide-title">
                ${title}
              </h1>

              <p class="slide-overview">
                ${
                  item.overview ||
                  "No description available."
                }
              </p>

            </div>

          </div>

        `;

      }
    ).join("");


  container.insertAdjacentHTML(
    "afterbegin",
    slidesHTML
  );


  startCarousel();

}


/* =========================================================
   CAROUSEL CONTROLS
   ========================================================= */

function showSlide(index) {

  const slides =
    document.querySelectorAll(
      ".carousel-slide"
    );


  if (!slides.length) {

    return;

  }


  slides.forEach(
    slide => {

      slide.classList.remove(
        "active"
      );

    }
  );


  currentSlide =
    (
      index +
      slides.length
    ) %
    slides.length;


  slides[currentSlide]
    .classList.add("active");

}


function nextSlide() {

  showSlide(
    currentSlide + 1
  );

}


function prevSlide() {

  showSlide(
    currentSlide - 1
  );

}


function startCarousel() {

  if (slideInterval) {

    clearInterval(
      slideInterval
    );

  }


  slideInterval =
    setInterval(
      nextSlide,
      5000
    );

}


/* =========================================================
   CARD RENDERER
   ========================================================= */

function createCard(
  item,
  showRank = false,
  index = 0
) {

  if (!item || !item.id) {

    return "";

  }


  /*
     Cache this item so the card can open it later.
  */

  const cachedItem =
    cacheItem(item);


  const mediaType =
    getMediaType(cachedItem);


  const title =
    cachedItem.title ||
    cachedItem.name ||
    "Untitled";


  const year =
    (
      cachedItem.release_date ||
      cachedItem.first_air_date ||
      ""
    ).split("-")[0] ||
    "N/A";


  const isLiked =
    likedItems.some(
      savedItem =>
        savedItem.id === cachedItem.id
    );


  const isWatchlisted =
    watchlist.some(
      savedItem =>
        savedItem.id === cachedItem.id
    );


  const poster =
    cachedItem.poster_path

      ? `${IMAGE_BASE}${cachedItem.poster_path}`

      : "https://via.placeholder.com/500x750?text=No+Image";


  return `

    <div
      class="movie-card"
      onclick="openDetailsById(${cachedItem.id}, '${mediaType}')"
    >

      <div class="poster-wrapper">

        <img
          src="${poster}"
          alt="${title}"
        >


        <div class="card-actions">

          <!-- WATCHLIST BUTTON -->

          <button
            class="action-btn watchlist-btn ${
              isWatchlisted
                ? "added"
                : ""
            }"
            onclick="event.stopPropagation(); toggleWatchlistById(${cachedItem.id}, '${mediaType}', this)"
            aria-label="Watchlist"
          >

            <i
              class="fa-solid ${
                isWatchlisted
                  ? "fa-check"
                  : "fa-plus"
              }"
            ></i>

          </button>


          <!-- LIKE BUTTON -->

          <button
            class="action-btn like-btn ${
              isLiked
                ? "liked"
                : ""
            }"
            onclick="event.stopPropagation(); toggleLikeById(${cachedItem.id}, '${mediaType}', this)"
            aria-label="Like"
          >

            <i class="fa-solid fa-heart"></i>

          </button>

        </div>


        ${
          showRank

            ? `
              <div class="rank-badge">
                ${index + 1}
              </div>
            `

            : ""
        }

      </div>


      <div class="card-info">

        <div class="movie-title">
          ${title}
        </div>


        <div class="card-meta">

          <span class="rating">

            <i class="fa-solid fa-star"></i>

            ${
              cachedItem.vote_average
                ? cachedItem.vote_average.toFixed(1)
                : "N/A"
            }

          </span>


          <span>
            ${year}
          </span>

        </div>

      </div>

    </div>

  `;

}


/* =========================================================
   TRENDING
   ========================================================= */

async function loadTrending(
  timeWindow = "day",
  btn = null
) {

  if (btn) {

    setActivePill(btn);

  }


  const actualWindow =
    timeWindow === "month"
      ? "week"
      : timeWindow;


  const data =
    await fetchData(
      `/trending/all/${actualWindow}?language=en-US`
    );


  const container =
    document.getElementById(
      "trending-container"
    );


  if (
    data &&
    data.results &&
    container
  ) {

    container.innerHTML =
      data.results
        .map(
          (item, index) =>
            createCard(
              item,
              true,
              index
            )
        )
        .join("");

  }

}


/* =========================================================
   LATEST
   ========================================================= */

async function loadLatest(
  type = "movie",
  btn = null
) {

  if (btn) {

    setActivePill(btn);

  }


  let endpoint;


  if (type === "movie") {

    endpoint =
      "/movie/now_playing?language=en-US&page=1";

  }

  else {

    endpoint =
      "/tv/on_the_air?language=en-US&page=1";

  }


  const data =
    await fetchData(
      endpoint
    );


  const container =
    document.getElementById(
      "latest-container"
    );


  if (
    data &&
    data.results &&
    container
  ) {

    container.innerHTML =
      data.results
        .map(
          item =>
            createCard(item)
        )
        .join("");

  }

}


/* =========================================================
   TOP RATED
   ========================================================= */

async function loadTopRated(
  type = "movie",
  btn = null
) {

  if (btn) {

    setActivePill(btn);

  }


  const data =
    await fetchData(
      `/${type}/top_rated?language=en-US&page=1`
    );


  const container =
    document.getElementById(
      "top-rated-container"
    );


  if (
    data &&
    data.results &&
    container
  ) {

    container.innerHTML =
      data.results
        .map(
          item =>
            createCard(item)
        )
        .join("");

  }

}


/* =========================================================
   CATEGORY FILTERING
   ========================================================= */

async function filterCategory(
  category,
  btn
) {

  setActivePill(btn);


  /*
     Your existing "All" behavior is kept.
  */

  if (category === "all") {

    return;

  }


  let endpoint =
    "/discover/movie?sort_by=popularity.desc";


  if (category === "tv") {

    endpoint =
      "/discover/tv?sort_by=popularity.desc";

  }


  if (category === "anime") {

    endpoint =
      "/discover/tv?with_keywords=210024|287501";

  }


  if (category === "asian") {

    endpoint =
      "/discover/movie?with_original_language=ko|ja|zh";

  }


  const data =
    await fetchData(
      endpoint
    );


  if (
    data &&
    data.results
  ) {

    /*
       Make sure category results have
       the correct media type.
    */

    const results =
      data.results.map(
        item => ({

          ...item,

          media_type:
            category === "tv" ||
            category === "anime"
              ? "tv"
              : "movie"

        })
      );


    document.getElementById(
      "modal-title"
    ).innerText =
      category.toUpperCase() +
      " SELECTION";


    document.getElementById(
      "grid-container"
    ).innerHTML =

      results
        .map(
          item =>
            createCard(item)
        )
        .join("");


    document.getElementById(
      "grid-modal"
    ).classList.add("active");

  }

}


/* =========================================================
   WATCHLIST
   ========================================================= */

function toggleWatchlistById(
  id,
  mediaType,
  btn
) {

  const item =
    getCachedItem(
      id,
      mediaType
    );


  if (!item) {

    return;

  }


  const index =
    watchlist.findIndex(
      savedItem =>
        savedItem.id === item.id
    );


  if (index > -1) {

    watchlist.splice(
      index,
      1
    );


    btn.classList.remove(
      "added"
    );


    btn.innerHTML =
      '<i class="fa-solid fa-plus"></i>';

  }

  else {

    watchlist.push(item);


    btn.classList.add(
      "added"
    );


    btn.innerHTML =
      '<i class="fa-solid fa-check"></i>';

  }


  localStorage.setItem(
    "veenema_watchlist",
    JSON.stringify(watchlist)
  );


  updateWatchlistCount();


  /*
     If this same movie/show is open in
     the details popup, update the popup.
  */

  if (
    currentDetailsItem &&
    currentDetailsItem.id === item.id
  ) {

    updateDetailsActionButtons(
      currentDetailsItem
    );

  }

}


/* =========================================================
   LIKE
   ========================================================= */

function toggleLikeById(
  id,
  mediaType,
  btn
) {

  const item =
    getCachedItem(
      id,
      mediaType
    );


  if (!item) {

    return;

  }


  const index =
    likedItems.findIndex(
      savedItem =>
        savedItem.id === item.id
    );


  if (index > -1) {

    likedItems.splice(
      index,
      1
    );


    btn.classList.remove(
      "liked"
    );

  }

  else {

    likedItems.push(item);


    btn.classList.add(
      "liked"
    );

  }


  localStorage.setItem(
    "veenema_likes",
    JSON.stringify(likedItems)
  );


  /*
     If this same item is currently open
     in the details popup, update it.
  */

  if (
    currentDetailsItem &&
    currentDetailsItem.id === item.id
  ) {

    updateDetailsActionButtons(
      currentDetailsItem
    );

  }

}


/* =========================================================
   WATCHLIST COUNT
   ========================================================= */

function updateWatchlistCount() {

  const count =
    document.getElementById(
      "watchlist-count"
    );


  if (count) {

    count.innerText =
      watchlist.length;

  }

}


/* =========================================================
   OPEN WATCHLIST
   ========================================================= */

function openWatchlist() {

  document.getElementById(
    "modal-title"
  ).innerText =
    "My Watchlist";


  const container =
    document.getElementById(
      "grid-container"
    );


  if (
    watchlist.length === 0
  ) {

    container.innerHTML =
      '<p style="color:var(--text-muted)">Your watchlist is empty.</p>';

  }

  else {

    /*
       Make sure every saved item is cached.
    */

    watchlist.forEach(
      item =>
        cacheItem(item)
    );


    container.innerHTML =
      watchlist
        .map(
          item =>
            createCard(item)
        )
        .join("");

  }


  document.getElementById(
    "grid-modal"
  ).classList.add("active");

}


/* =========================================================
   CLOSE GRID MODAL
   ========================================================= */

function closeGridModal() {

  document.getElementById(
    "grid-modal"
  ).classList.remove(
    "active"
  );

}


/* =========================================================
   SEARCH MODAL
   ========================================================= */

function openSearch() {

  document.getElementById(
    "search-modal"
  ).classList.add(
    "active"
  );


  document.getElementById(
    "search-input"
  ).focus();

}


function closeSearch() {

  document.getElementById(
    "search-modal"
  ).classList.remove(
    "active"
  );

}


/* =========================================================
   SEARCH
   ========================================================= */

async function handleSearch(query) {

  const container =
    document.getElementById(
      "search-results"
    );


  if (!query.trim()) {

    container.innerHTML =
      "";

    return;

  }


  /*
     Every search gets a number.

     If the user types quickly, an older TMDB
     response won't overwrite the newest search.
  */

  const requestNumber =
    ++searchRequestNumber;


  container.innerHTML = `

    <div
      style="
        padding:18px;
        text-align:center;
        color:var(--text-muted);
      "
    >

      Searching...

    </div>

  `;


  const data =
    await fetchData(
      `/search/multi?query=${encodeURIComponent(query)}&language=en-US`
    );


  /*
     Ignore old searches.
  */

  if (
    requestNumber !== searchRequestNumber
  ) {

    return;

  }


  if (
    !data ||
    !data.results
  ) {

    container.innerHTML = `

      <div
        style="
          padding:20px;
          color:var(--text-muted);
          text-align:center;
        "
      >

        Something went wrong.
        Please try again.

      </div>

    `;

    return;

  }


  /*
     ONLY show movies and TV shows.

     People from TMDB multi-search are removed.
  */

  const results =
    data.results
      .filter(
        item =>
          item.media_type === "movie" ||
          item.media_type === "tv"
      )
      .slice(0, 8);


  if (
    results.length === 0
  ) {

    container.innerHTML = `

      <div
        style="
          padding:20px;
          color:var(--text-muted);
          text-align:center;
        "
      >

        No movies or TV shows found.

      </div>

    `;

    return;

  }


  /*
     Cache search results.
  */

  results.forEach(
    item =>
      cacheItem(item)
  );


  container.innerHTML =
    results
      .map(
        item => {

          const title =
            item.title ||
            item.name ||
            "Untitled";


          const mediaType =
            item.media_type;


          const typeText =
            mediaType === "tv"
              ? "TV SHOW"
              : "MOVIE";


          const poster =
            item.poster_path

              ? `${IMAGE_BASE}${item.poster_path}`

              : "https://via.placeholder.com/45x65?text=No+Image";


          return `

            <div
              class="search-item"
              onclick="openDetailsById(${item.id}, '${mediaType}')"
            >

              <img
                src="${poster}"
                alt="${title}"
              >


              <div>

                <div
                  style="
                    font-weight:600;
                    margin-bottom:4px;
                  "
                >

                  ${title}

                </div>


                <div
                  style="
                    font-size:0.8rem;
                    color:var(--text-muted);
                  "
                >

                  ${typeText}

                  •

                  ${
                    item.vote_average
                      ? item.vote_average.toFixed(1)
                      : "N/A"
                  }

                </div>

              </div>

            </div>

          `;

        }
      )
      .join("");

}


/* =========================================================
   OPEN DETAILS BY ID
   ========================================================= */

/*
   THIS IS THE IMPORTANT FUNCTION FOR YOUR PROBLEM.

   When you search:

       How to Lose a Guy in 10 Days

   and click it, this function receives:

       movie ID
       movie type

   and opens the details popup.
*/

async function openDetailsById(
  id,
  mediaType
) {

  /*
     Try to get the item that was already
     loaded by search/cards.
  */

  let item =
    getCachedItem(
      id,
      mediaType
    );


  /*
     If it isn't cached for some reason,
     create a basic item and continue.
  */

  if (!item) {

    item = {

      id: id,

      media_type: mediaType

    };

  }


  await openDetails(
    item
  );

}


/* =========================================================
   OPEN DETAILS POPUP
   ========================================================= */

async function openDetails(item) {

  if (
    !item ||
    !item.id
  ) {

    return;

  }


  /*
     Determine whether this is a movie or TV show.
  */

  const mediaType =
    getMediaType(item);


  /*
     Cache it.
  */

  cacheItem({

    ...item,

    media_type: mediaType

  });


  /*
     Close search and grid modals.
  */

  closeSearch();

  closeGridModal();


  /*
     Get popup elements.
  */

  const modal =
    document.getElementById(
      "details-modal"
    );


  const titleElement =
    document.getElementById(
      "details-title"
    );


  const posterElement =
    document.getElementById(
      "details-poster"
    );


  const backdropElement =
    document.getElementById(
      "details-backdrop"
    );


  const typeElement =
    document.getElementById(
      "details-type"
    );


  const yearElement =
    document.getElementById(
      "details-year"
    );


  const ratingElement =
    document
      .getElementById(
        "details-rating"
      )
      .querySelector("span");


  const overviewElement =
    document.getElementById(
      "details-overview"
    );


  const runtimeElement =
    document.getElementById(
      "details-runtime"
    );


  const genresElement =
    document.getElementById(
      "details-genres"
    );


  /*
     BASIC INFORMATION
     appears immediately.
  */

  const basicTitle =
    item.title ||
    item.name ||
    "Untitled";


  titleElement.innerText =
    basicTitle;


  typeElement.innerText =
    mediaType === "tv"
      ? "TV SHOW"
      : "MOVIE";


  yearElement.innerText =
    (
      item.release_date ||
      item.first_air_date ||
      ""
    ).split("-")[0] ||
    "N/A";


  ratingElement.innerText =
    item.vote_average
      ? item.vote_average.toFixed(1)
      : "N/A";


  overviewElement.innerText =
    item.overview ||
    "Loading description...";


  runtimeElement.innerText =
    "";


  genresElement.innerHTML =
    "";


  /*
     POSTER
  */

  if (item.poster_path) {

    posterElement.src =
      `${IMAGE_BASE}${item.poster_path}`;

  }

  else {

    posterElement.src =
      "https://via.placeholder.com/500x750?text=No+Image";

  }


  posterElement.alt =
    basicTitle;


  /*
     BACKDROP
  */

  if (item.backdrop_path) {

    backdropElement.style.backgroundImage =
      `url("${BACKDROP_BASE}${item.backdrop_path}")`;

  }

  else if (item.poster_path) {

    backdropElement.style.backgroundImage =
      `url("${IMAGE_BASE}${item.poster_path}")`;

  }

  else {

    backdropElement.style.backgroundImage =
      "none";

  }


  /*
     Save current popup item.
  */

  currentDetailsItem = {

    ...item,

    media_type: mediaType

  };


  /*
     Update buttons.
  */

  updateDetailsActionButtons(
    currentDetailsItem
  );


  /*
     SHOW POPUP NOW.
  */

  modal.classList.add(
    "active"
  );


  /*
     Get FULL movie/show information from TMDB.

     This is what gives us:
     - full overview
     - genres
     - runtime
     - seasons
     - backdrop
     - complete rating
     - etc.
  */

  const details =
    await fetchData(
      `/${mediaType}/${item.id}?language=en-US`
    );


  /*
     If the user closed the popup while
     TMDB was loading, don't update it.
  */

  if (
    !currentDetailsItem ||
    currentDetailsItem.id !== item.id
  ) {

    return;

  }


  if (!details) {

    return;

  }


  /*
     Combine the search/card information
     with the full TMDB details.
  */

  currentDetailsItem = {

    ...item,

    ...details,

    media_type: mediaType

  };


  /*
     Cache the full details.
  */

  cacheItem(
    currentDetailsItem
  );


  /*
     TITLE
  */

  const finalTitle =
    details.title ||
    details.name ||
    basicTitle;


  titleElement.innerText =
    finalTitle;


  /*
     POSTER
  */

  if (details.poster_path) {

    posterElement.src =
      `${IMAGE_BASE}${details.poster_path}`;

  }


  /*
     BACKDROP
  */

  if (details.backdrop_path) {

    backdropElement.style.backgroundImage =
      `url("${BACKDROP_BASE}${details.backdrop_path}")`;

  }


  /*
     TYPE
  */

  typeElement.innerText =
    mediaType === "tv"
      ? "TV SHOW"
      : "MOVIE";


  /*
     YEAR
  */

  yearElement.innerText =
    (
      details.release_date ||
      details.first_air_date ||
      ""
    ).split("-")[0] ||
    "N/A";


  /*
     RATING
  */

  ratingElement.innerText =
    details.vote_average
      ? details.vote_average.toFixed(1)
      : "N/A";


  /*
     ABOUT
  */

  overviewElement.innerText =
    details.overview ||
    "No description available.";


  /*
     GENRES
  */

  if (
    details.genres &&
    details.genres.length
  ) {

    genresElement.innerHTML =
      details.genres
        .map(
          genre => `

            <span class="details-genre">
              ${genre.name}
            </span>

          `
        )
        .join("");

  }

  else {

    genresElement.innerHTML =
      "";

  }


  /*
     RUNTIME
  */

  let runtimeText =
    "";


  if (
    mediaType === "movie"
  ) {

    if (
      details.runtime
    ) {

      const hours =
        Math.floor(
          details.runtime / 60
        );


      const minutes =
        details.runtime % 60;


      if (hours > 0) {

        runtimeText =
          `${hours}h ${minutes}m`;

      }

      else {

        runtimeText =
          `${minutes}m`;

      }

    }

  }

  else {

    if (
      details.number_of_seasons
    ) {

      runtimeText =
        `${details.number_of_seasons} ${
          details.number_of_seasons === 1
            ? "Season"
            : "Seasons"
        }`;

    }

  }


  runtimeElement.innerText =
    runtimeText;


  /*
     Update popup buttons again
     using the complete item.
  */

  updateDetailsActionButtons(
    currentDetailsItem
  );

}


/* =========================================================
   DETAILS POPUP BUTTONS
   ========================================================= */

function updateDetailsActionButtons(
  item
) {

  if (!item) {

    return;

  }


  const watchlistButton =
    document.getElementById(
      "details-watchlist-btn"
    );


  const likeButton =
    document.getElementById(
      "details-like-btn"
    );


  if (
    !watchlistButton ||
    !likeButton
  ) {

    return;

  }


  const isWatchlisted =
    watchlist.some(
      savedItem =>
        savedItem.id === item.id
    );


  const isLiked =
    likedItems.some(
      savedItem =>
        savedItem.id === item.id
    );


  /*
     WATCHLIST
  */

  watchlistButton.classList.toggle(
    "active",
    isWatchlisted
  );


  if (isWatchlisted) {

    watchlistButton.innerHTML = `

      <i class="fa-solid fa-check"></i>

      <span>
        Remove from Watchlist
      </span>

    `;

  }

  else {

    watchlistButton.innerHTML = `

      <i class="fa-solid fa-plus"></i>

      <span>
        Add to Watchlist
      </span>

    `;

  }


  /*
     LIKE
  */

  likeButton.classList.toggle(
    "active",
    isLiked
  );


  if (isLiked) {

    likeButton.innerHTML = `

      <i class="fa-solid fa-heart"></i>

      <span>
        Liked
      </span>

    `;

  }

  else {

    likeButton.innerHTML = `

      <i class="fa-solid fa-heart"></i>

      <span>
        Like
      </span>

    `;

  }


  /*
     WATCHLIST CLICK
  */

  watchlistButton.onclick =
    function () {

      toggleDetailsWatchlist();

    };


  /*
     LIKE CLICK
  */

  likeButton.onclick =
    function () {

      toggleDetailsLike();

    };

}


/* =========================================================
   DETAILS -> WATCHLIST
   ========================================================= */

function toggleDetailsWatchlist() {

  if (
    !currentDetailsItem
  ) {

    return;

  }


  const item =
    currentDetailsItem;


  const index =
    watchlist.findIndex(
      savedItem =>
        savedItem.id === item.id
    );


  if (index > -1) {

    watchlist.splice(
      index,
      1
    );

  }

  else {

    watchlist.push(
      item
    );

  }


  localStorage.setItem(
    "veenema_watchlist",
    JSON.stringify(watchlist)
  );


  updateWatchlistCount();


  updateDetailsActionButtons(
    item
  );

}


/* =========================================================
   DETAILS -> LIKE
   ========================================================= */

function toggleDetailsLike() {

  if (
    !currentDetailsItem
  ) {

    return;

  }


  const item =
    currentDetailsItem;


  const index =
    likedItems.findIndex(
      savedItem =>
        savedItem.id === item.id
    );


  if (index > -1) {

    likedItems.splice(
      index,
      1
    );

  }

  else {

    likedItems.push(
      item
    );

  }


  localStorage.setItem(
    "veenema_likes",
    JSON.stringify(likedItems)
  );


  updateDetailsActionButtons(
    item
  );

}


/* =========================================================
   CLOSE DETAILS POPUP
   ========================================================= */

function closeDetails() {

  const modal =
    document.getElementById(
      "details-modal"
    );


  if (!modal) {

    return;

  }


  modal.classList.remove(
    "active"
  );


  currentDetailsItem =
    null;

}


/* =========================================================
   CLOSE DETAILS BY CLICKING OUTSIDE
   ========================================================= */

function closeDetailsFromBackground(
  event
) {

  /*
     Only close if the user clicked
     the dark background itself.

     Clicking inside the popup does NOT close it.
  */

  if (
    event.target.id ===
    "details-modal"
  ) {

    closeDetails();

  }

}


/* =========================================================
   ESCAPE KEY
   ========================================================= */

document.addEventListener(
  "keydown",
  function (event) {

    if (
      event.key === "Escape"
    ) {

      closeDetails();

      closeSearch();

    }

  }
);


/* =========================================================
   ACTIVE PILL HELPER
   ========================================================= */

function setActivePill(btn) {

  if (!btn) {

    return;

  }


  const parent =
    btn.parentElement;


  if (!parent) {

    return;

  }


  parent
    .querySelectorAll(
      ".pill-btn"
    )
    .forEach(
      button => {

        button.classList.remove(
          "active"
        );

      }
    );


  btn.classList.add(
    "active"
  );

}