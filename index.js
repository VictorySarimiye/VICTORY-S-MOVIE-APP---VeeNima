const READ_TOKEN = "eyJhbGciOiJIUzI1NiJ9.eyJhdWQiOiI3NDlkNTM2MDQ1Y2YwYTFmZjYwNjBmYzZmZWM4MGQxZSIsIm5iZiI6MTc4NDEwNDk3MC4yNzgsInN1YiI6IjZhNTc0ODBhNWMwZGFjYTY4NDVmMjE4NyIsInNjb3BlcyI6WyJhcGlfcmVhZCJdLCJ2ZXJzaW9uIjoxfQ.9S7__9EyyacpvO7gVEsjb9TOX34BJwso17V69xvAscw";
const BASE_URL = "https://api.themoviedb.org/3";
const IMAGE_BASE = "https://image.tmdb.org/t/p/w500";
const BACKDROP_BASE = "https://image.tmdb.org/t/p/original";

let watchlist = JSON.parse(localStorage.getItem('veenema_watchlist')) || [];
let likedItems = JSON.parse(localStorage.getItem('veenema_likes')) || [];
let currentSlide = 0;
let slideInterval;

const options = {
  method: 'GET',
  headers: {
    accept: 'application/json',
    Authorization: `Bearer ${READ_TOKEN}`
  }
};

// Helper Fetch
async function fetchData(endpoint) {
  try {
    const response = await fetch(`${BASE_URL}${endpoint}`, options);
    return await response.json();
  } catch (err) {
    console.error(err);
  }
}

// Initialize App
document.addEventListener("DOMContentLoaded", () => {
  loadCarousel();
  loadTrending('day');
  loadLatest('movie');
  loadTopRated('movie');
  updateWatchlistCount();
});

// --- CAROUSEL (10 Movies) ---
async function loadCarousel() {
  const data = await fetchData('/trending/all/day?language=en-US');
  if (!data || !data.results) return;
  
  const items = data.results.slice(0, 10);
  const container = document.getElementById('hero-carousel');
  
  const slidesHTML = items.map((item, idx) => `
    <div class="carousel-slide ${idx === 0 ? 'active' : ''}" style="background-image: url('${BACKDROP_BASE}${item.backdrop_path || item.poster_path}')">
      <div class="slide-overlay">
        <h1 class="slide-title">${item.title || item.name}</h1>
        <p class="slide-overview">${item.overview || 'No description available.'}</p>
      </div>
    </div>
  `).join('');

  container.insertAdjacentHTML('afterbegin', slidesHTML);
  startCarousel();
}

function showSlide(index) {
  const slides = document.querySelectorAll('.carousel-slide');
  slides.forEach(s => s.classList.remove('active'));
  currentSlide = (index + slides.length) % slides.length;
  slides[currentSlide].classList.add('active');
}

function nextSlide() { showSlide(currentSlide + 1); }
function prevSlide() { showSlide(currentSlide - 1); }

function startCarousel() {
  slideInterval = setInterval(nextSlide, 5000);
}

// --- CARD RENDERER ---
function createCard(item, showRank = false, index = 0) {
  const title = item.title || item.name;
  const year = (item.release_date || item.first_air_date || '').split('-')[0] || '2026';
  const isLiked = likedItems.some(i => i.id === item.id);
  const isWatchlisted = watchlist.some(i => i.id === item.id);
  const poster = item.poster_path ? `${IMAGE_BASE}${item.poster_path}` : 'https://via.placeholder.com/500x750?text=No+Image';

  return `
    <div class="movie-card">
      <div class="poster-wrapper">
        <img src="${poster}" alt="${title}">
        <div class="card-actions">
          <button class="action-btn watchlist-btn ${isWatchlisted ? 'added' : ''}" onclick='toggleWatchlist(${JSON.stringify(item).replace(/'/g, "&apos;")}, this)'>
            <i class="fa-solid ${isWatchlisted ? 'fa-check' : 'fa-plus'}"></i>
          </button>
          <button class="action-btn like-btn ${isLiked ? 'liked' : ''}" onclick='toggleLike(${JSON.stringify(item).replace(/'/g, "&apos;")}, this)'>
            <i class="fa-solid fa-heart"></i>
          </button>
        </div>
        ${showRank ? `<div class="rank-badge">${index + 1}</div>` : ''}
      </div>
      <div class="card-info">
        <div class="movie-title">${title}</div>
        <div class="card-meta">
          <span class="rating"><i class="fa-solid fa-star"></i> ${item.vote_average ? item.vote_average.toFixed(1) : 'N/A'}</span>
          <span>${year}</span>
        </div>
      </div>
    </div>
  `;
}

// --- SECTIONS LOADING ---
async function loadTrending(timeWindow = 'day', btn = null) {
  if(btn) setActivePill(btn);
  const data = await fetchData(`/trending/all/${timeWindow === 'month' ? 'week' : timeWindow}?language=en-US`);
  const container = document.getElementById('trending-container');
  if (data && data.results) {
    container.innerHTML = data.results.map((item, idx) => createCard(item, true, idx)).join('');
  }
}

async function loadLatest(type = 'movie', btn = null) {
  if(btn) setActivePill(btn);
  const data = await fetchData(`/${type}/now_playing?language=en-US&page=1`) || await fetchData(`/${type}/on_the_air?language=en-US&page=1`);
  const container = document.getElementById('latest-container');
  if (data && data.results) {
    container.innerHTML = data.results.map(item => createCard(item)).join('');
  }
}

async function loadTopRated(type = 'movie', btn = null) {
  if(btn) setActivePill(btn);
  const data = await fetchData(`/${type}/top_rated?language=en-US&page=1`);
  const container = document.getElementById('top-rated-container');
  if (data && data.results) {
    container.innerHTML = data.results.map(item => createCard(item)).join('');
  }
}

// --- CATEGORY FILTERING ---
async function filterCategory(category, btn) {
  setActivePill(btn);
  if(category === 'all') return;
  
  let endpoint = '/discover/movie?sort_by=popularity.desc';
  if(category === 'tv') endpoint = '/discover/tv?sort_by=popularity.desc';
  if(category === 'anime') endpoint = '/discover/tv?with_keywords=210024|287501';
  if(category === 'asian') endpoint = '/discover/movie?with_original_language=ko|ja|zh';

  const data = await fetchData(endpoint);
  if(data && data.results) {
    document.getElementById('modal-title').innerText = category.toUpperCase() + " SELECTION";
    document.getElementById('grid-container').innerHTML = data.results.map(item => createCard(item)).join('');
    document.getElementById('grid-modal').classList.add('active');
  }
}

// --- WATCHLIST & LIKE SYSTEM ---
function toggleWatchlist(item, btn) {
  const idx = watchlist.findIndex(i => i.id === item.id);
  if (idx > -1) {
    watchlist.splice(idx, 1);
    btn.classList.remove('added');
    btn.innerHTML = '<i class="fa-solid fa-plus"></i>';
  } else {
    watchlist.push(item);
    btn.classList.add('added');
    btn.innerHTML = '<i class="fa-solid fa-check"></i>';
  }
  localStorage.setItem('veenema_watchlist', JSON.stringify(watchlist));
  updateWatchlistCount();
}

function toggleLike(item, btn) {
  const idx = likedItems.findIndex(i => i.id === item.id);
  if (idx > -1) {
    likedItems.splice(idx, 1);
    btn.classList.remove('liked');
  } else {
    likedItems.push(item);
    btn.classList.add('liked');
  }
  localStorage.setItem('veenema_likes', JSON.stringify(likedItems));
}

function updateWatchlistCount() {
  document.getElementById('watchlist-count').innerText = watchlist.length;
}

function openWatchlist() {
  document.getElementById('modal-title').innerText = "My Watchlist";
  const container = document.getElementById('grid-container');
  if(watchlist.length === 0) {
    container.innerHTML = '<p style="color:var(--text-muted)">Your watchlist is empty.</p>';
  } else {
    container.innerHTML = watchlist.map(item => createCard(item)).join('');
  }
  document.getElementById('grid-modal').classList.add('active');
}

function closeGridModal() {
  document.getElementById('grid-modal').classList.remove('active');
}

// --- SEARCH ---
function openSearch() {
  document.getElementById('search-modal').classList.add('active');
  document.getElementById('search-input').focus();
}

function closeSearch() {
  document.getElementById('search-modal').classList.remove('active');
}

async function handleSearch(query) {
  const container = document.getElementById('search-results');
  if (!query.trim()) {
    container.innerHTML = '';
    return;
  }

  const data = await fetchData(`/search/multi?query=${encodeURIComponent(query)}&language=en-US`);
  if (data && data.results) {
    container.innerHTML = data.results.slice(0, 8).map(item => `
      <div class="search-item">
        <img src="${item.poster_path ? IMAGE_BASE + item.poster_path : 'https://via.placeholder.com/45x65'}" alt="">
        <div>
          <div style="font-weight:600">${item.title || item.name}</div>
          <div style="font-size:0.8rem; color:var(--text-muted)">${(item.media_type || '').toUpperCase()} • ${item.vote_average ? item.vote_average.toFixed(1) : 'N/A'}</div>
        </div>
      </div>
    `).join('');
  }
}

// --- HELPER ---
function setActivePill(btn) {
  const parent = btn.parentElement;
  parent.querySelectorAll('.pill-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
}