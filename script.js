// ============================================
// SETUP — create the audio engine + grab your HTML elements
// ============================================

const audio = new Audio();  // this is the browser's built-in audio player

// These lines find your existing HTML elements by their class names
const songTitle = document.querySelector('.songTitle');
const artistName = document.querySelector('.artistName');
const progressBar = document.querySelector('.progressbar');
const volumeSlider = document.querySelector('.volume');
const playlistItems = document.querySelector('.playlistItems');
const playBtn = document.querySelector('.playBtn');
const pauseBtn = document.querySelector('.pauseBtn');
const nextBtn = document.querySelector('.nextBtn');
const prevBtn = document.querySelector('.prevBtn');
const columnOne = document.querySelector('.columnOne');

// ============================================
// STATE — variables that track what's happening
// ============================================

let playlist = [];      // will hold all song objects from iTunes
let currentIndex = 0;   // which song is playing right now
let isPlaying = false;  // is audio currently playing?
let isDragging = false; // is user dragging the progress bar?

// ============================================
// BUILD THE PROGRESS BAR + VOLUME SLIDER
// (your HTML had <span> placeholders — we replace them with real inputs)
// ============================================

// Create a real range input for progress and drop it where your span was
const progressInput = document.createElement('input');
progressInput.type = 'range';
progressInput.min = 0;
progressInput.max = 100;
progressInput.value = 0;
progressInput.step = 1;
progressInput.style.cssText = 'width:100%; accent-color: var(--green); cursor:pointer; margin: 10px 0;';
progressBar.replaceWith(progressInput);  // swap the span for the real input

// Same for volume
const volumeInput = document.createElement('input');
volumeInput.type = 'range';
volumeInput.min = 0;
volumeInput.max = 1;
volumeInput.value = 0.8;
volumeInput.step = 0.01;
volumeInput.style.cssText = 'width:60%; accent-color: var(--blue); cursor:pointer; margin: 10px 0;';
volumeSlider.replaceWith(volumeInput);
audio.volume = 0.8;

// ============================================
// FETCH SONGS — this calls the iTunes API
// ============================================

async function fetchSongs(searchTerm) {
  // Tell the user something is happening
  songTitle.textContent = 'Loading...';
  artistName.textContent = '';
  playlistItems.innerHTML = '<li>Fetching songs...</li>';

  try {
    // Step 1: Build the URL. encodeURIComponent handles spaces & special chars
    // e.g. "Burna Boy" becomes "Burna%20Boy" so the URL doesn't break
    const url = `https://itunes.apple.com/search?term=${encodeURIComponent(searchTerm)}&entity=song&limit=12&media=music`;

    // Step 2: fetch() sends the request. await waits for iTunes to respond
    const res = await fetch(url);

    // Step 3: .json() converts the raw text response into a JS object
    const data = await res.json();

    // Step 4: Filter out songs with no preview URL (some tracks don't have one)
    const results = data.results.filter(r => r.previewUrl);

    if (results.length === 0) {
      songTitle.textContent = 'No results found';
      playlistItems.innerHTML = '<li>Try a different search</li>';
      return;
    }

    // Step 5: Map iTunes data into our own cleaner objects
    // data.results[0] looks like: { trackName, artistName, previewUrl, artworkUrl100, ... }
    playlist = results.map(r => ({
      title: r.trackName,
      artist: r.artistName,
      preview: r.previewUrl,                              // 30-sec MP3 URL — goes straight into audio.src
      art: r.artworkUrl100.replace('100x100', '600x600'), // bigger image for background
      thumb: r.artworkUrl100                              // small image for playlist
    }));

    // Step 6: Build the playlist UI then load the first song
    renderPlaylist();
    loadSong(0, true); // true = autoplay

  } catch (err) {
    // If anything goes wrong (no internet, API down, etc.) show an error
    songTitle.textContent = 'Error loading songs';
    artistName.textContent = 'Check your internet connection';
    console.error('iTunes fetch error:', err);
  }
}

// ============================================
// RENDER PLAYLIST — builds the <li> items in your <ul class="playlistItems">
// ============================================

function renderPlaylist() {
  playlistItems.innerHTML = ''; // clear old items first

  playlist.forEach((song, i) => {
    const li = document.createElement('li');

    // Style each item to match your theme
    li.style.cssText = `
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 8px 12px;
      cursor: pointer;
      border-bottom: 1px solid rgba(255,255,255,0.1);
      font-size: 0.7rem;
      text-align: left;
      transition: background 0.2s;
    `;

    // Small album thumbnail
    const img = document.createElement('img');
    img.src = song.thumb;
    img.alt = song.title;
    img.style.cssText = 'width:40px; height:40px; border-radius:4px; object-fit:cover; flex-shrink:0;';

    // Song name + artist stacked
    const info = document.createElement('div');
    info.innerHTML = `
      <div style="color: var(--white); font-weight:600;">${song.title}</div>
      <div style="color: var(--green); font-size:0.85em;">${song.artist}</div>
    `;

    li.appendChild(img);
    li.appendChild(info);

    // Click a playlist item to play it
    li.addEventListener('click', () => loadSong(i, true));

    // Hover highlight using your green colour
    li.addEventListener('mouseenter', () => li.style.background = 'rgba(80,216,144,0.1)');
    li.addEventListener('mouseleave', () => {
      li.style.background = i === currentIndex ? 'rgba(80,216,144,0.15)' : '';
    });

    playlistItems.appendChild(li);
  });
}

// ============================================
// HIGHLIGHT ACTIVE SONG in the playlist
// ============================================

function highlightActive() {
  // Loop through all <li> items and style the current one differently
  const items = playlistItems.querySelectorAll('li');
  items.forEach((li, i) => {
    li.style.background = i === currentIndex ? 'rgba(80,216,144,0.15)' : '';
    li.style.borderLeft = i === currentIndex ? '3px solid var(--green)' : '3px solid transparent';
  });

  // Scroll the active item into view automatically
  if (items[currentIndex]) {
    items[currentIndex].scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
}

// ============================================
// LOAD SONG — updates the UI and starts playing
// ============================================

function loadSong(index, autoplay = false) {
  currentIndex = index;
  const song = playlist[index];
  if (!song) return;

  // Update your existing HTML elements
  songTitle.textContent = song.title;
  artistName.textContent = song.artist;

  // Set the album art as the background of columnOne
  columnOne.style.backgroundImage = `url('${song.art}')`;
  columnOne.style.backgroundSize = 'cover';
  columnOne.style.backgroundPosition = 'center';
  // Dark overlay so your white text is still readable over the image
  columnOne.style.boxShadow = 'inset 0 0 0 2000px rgba(39,39,39,0.65)';

  // Point the audio engine at the preview MP3
  audio.src = song.preview;
  progressInput.value = 0; // reset progress bar

  if (autoplay) {
    audio.play()
      .then(() => { isPlaying = true; })
      .catch(err => console.warn('Playback blocked:', err));
    // Browsers sometimes block autoplay — user needs to click first
  }

  highlightActive();
}

// ============================================
// BUTTON CONTROLS
// ============================================

playBtn.addEventListener('click', () => {
  audio.play();
  isPlaying = true;
});

pauseBtn.addEventListener('click', () => {
  audio.pause();
  isPlaying = false;
});

nextBtn.addEventListener('click', () => {
  // % playlist.length wraps back to 0 after the last song
  const next = (currentIndex + 1) % playlist.length;
  loadSong(next, true);
});

prevBtn.addEventListener('click', () => {
  // + playlist.length stops it going negative
  const prev = (currentIndex - 1 + playlist.length) % playlist.length;
  loadSong(prev, true);
});

// ============================================
// AUTOPLAY NEXT SONG when current one finishes
// ============================================

audio.addEventListener('ended', () => {
  const next = (currentIndex + 1) % playlist.length;
  loadSong(next, true); // automatically plays the next track
});

// ============================================
// PROGRESS BAR — updates as song plays
// ============================================

audio.addEventListener('timeupdate', () => {
  // Don't update while user is dragging the bar
  if (!isDragging && audio.duration) {
    // Convert current position to a 0-100 percentage
    progressInput.value = Math.round((audio.currentTime / audio.duration) * 100);
  }
});

progressInput.addEventListener('mousedown', () => { isDragging = true; });

progressInput.addEventListener('mouseup', () => {
  isDragging = false;
  if (audio.duration) {
    // Seek to wherever the user dragged to
    audio.currentTime = (progressInput.value / 100) * audio.duration;
  }
});

// ============================================
// VOLUME SLIDER
// ============================================

volumeInput.addEventListener('input', () => {
  audio.volume = volumeInput.value; // 0.0 = mute, 1.0 = full
});

// ============================================
// KICK EVERYTHING OFF — load Afrobeats on page start
// ============================================

fetchSongs('Afrobeats hits 2024');