const screens = [...document.querySelectorAll(".screen")];
const siteAudio = document.getElementById("site-audio");
// Keep the music gentle even when the device volume is turned up.
siteAudio.volume = 0.02;
const volumeSlider = document.getElementById("volume-slider");
const volumeValue = document.getElementById("volume-value");

// The slider is intentionally capped at 5% to prevent unexpectedly loud playback.
function setMusicVolume(value) {
  const percent = Math.max(0, Math.min(5, Number(value)));
  const volume = percent / 100;
  siteAudio.volume = volume;
  volumeSlider.value = String(percent);
  volumeValue.textContent = `${percent}%`;
  try { localStorage.setItem("iwantuback-music-volume", String(volume)); } catch (error) {}
}

try {
  const savedVolume = localStorage.getItem("iwantuback-music-volume");
  if (savedVolume !== null) setMusicVolume(Math.min(5, Number(savedVolume) * 100));
  else setMusicVolume(2);
} catch (error) {
  setMusicVolume(2);
}

volumeSlider.addEventListener("input", event => setMusicVolume(event.target.value));

const tracks = {
  home: "assets/merry-christmas-please-dont-call.mp3",
  second: "assets/what-if-i-call.mp3",
  apology: "assets/im-scared-ill-never-sleep-again.mp3",
  album: "assets/mahika.mp3"
};

let musicStartedByVisitor = false;
let currentTrack = "";

function updatePlayButtons(isPlaying) {
  document.querySelectorAll(".play-button").forEach(button => {
    button.textContent = button.dataset.track === currentTrack && isPlaying ? "Ⅱ" : "▶";
  });
}

async function switchTrack(screenId, shouldPlay = musicStartedByVisitor) {
  const nextTrack = tracks[screenId];
  if (!nextTrack) return;

  if (currentTrack !== nextTrack) {
    currentTrack = nextTrack;
    siteAudio.src = nextTrack;
    siteAudio.load();
  }

  if (shouldPlay) {
    try {
      await siteAudio.play();
      musicStartedByVisitor = true;
      updatePlayButtons(true);
    } catch (error) {
      updatePlayButtons(false);
    }
  } else {
    updatePlayButtons(false);
  }
}

// Browsers block sound on a fresh visit until the visitor interacts.
document.addEventListener("pointerdown", event => {
  if (!(event.target instanceof Element)) return;
  if (event.target.closest(".play-button")) return;
  if (musicStartedByVisitor) return;
  const activeScreen = document.querySelector(".screen.active");
  if (!activeScreen || !tracks[activeScreen.id]) return;
  musicStartedByVisitor = true;
  switchTrack(activeScreen.id, true);
});

function showScreen(id) {
  screens.forEach(screen => screen.classList.toggle("active", screen.id === id));
  switchTrack(id);
  window.scrollTo({ top: 0, behavior: "smooth" });
}

document.querySelectorAll("[data-go]").forEach(button => {
  button.addEventListener("click", () => showScreen(button.dataset.go));
});

document.querySelectorAll(".play-button").forEach(button => {
  button.addEventListener("click", async () => {
    const screenId = button.dataset.track;
    const track = tracks[screenId];
    if (!track) return;

    if (currentTrack !== track) {
      currentTrack = track;
      siteAudio.src = track;
      siteAudio.load();
    }

    if (siteAudio.paused) {
      try {
        await siteAudio.play();
        musicStartedByVisitor = true;
        updatePlayButtons(true);
      } catch (error) {
        updatePlayButtons(false);
        alert("This song couldn't be played. Please check that its MP3 file is uploaded in the assets folder.");
      }
    } else {
      siteAudio.pause();
      updatePlayButtons(false);
    }
  });
});

siteAudio.addEventListener("ended", () => updatePlayButtons(false));
siteAudio.addEventListener("pause", () => updatePlayButtons(false));
siteAudio.addEventListener("play", () => updatePlayButtons(true));

const DB_NAME = "iwantuback-memories";
const STORE = "photos";
let database;
let pendingFiles = [];

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: "id", autoIncrement: true });
    request.onsuccess = () => { database = request.result; resolve(database); };
    request.onerror = () => reject(request.error);
  });
}
function photoTransaction(mode, action) {
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE, mode);
    const request = action(transaction.objectStore(STORE));
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
const grid = document.getElementById("album-grid");
const emptyState = document.getElementById("empty-state");
const modal = document.getElementById("photo-modal");
const preview = document.getElementById("photo-preview");
const dateInput = document.getElementById("photo-date");
const descriptionInput = document.getElementById("photo-description");

function formatDate(value) {
  if (!value) return "A day to remember";
  return new Date(value + "T00:00:00").toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });
}
async function renderAlbum() {
  const photos = await photoTransaction("readonly", store => store.getAll());
  grid.querySelectorAll(".memory-card").forEach(card => card.remove());
  emptyState.style.display = photos.length ? "none" : "block";
  photos.sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  photos.forEach(photo => {
    const card = document.createElement("article");
    card.className = "memory-card";
    const image = document.createElement("img");
    image.src = photo.image;
    image.alt = photo.description || "A saved memory";
    const copy = document.createElement("div");
    copy.className = "memory-copy";
    const date = document.createElement("div");
    date.className = "memory-date";
    date.textContent = formatDate(photo.date);
    const description = document.createElement("p");
    description.className = "memory-description";
    description.textContent = photo.description || "A little moment worth keeping.";
    const remove = document.createElement("button");
    remove.className = "delete-memory";
    remove.textContent = "Remove memory";
    remove.addEventListener("click", async () => {
      if (confirm("Remove this photo from this browser?")) {
        await photoTransaction("readwrite", store => store.delete(photo.id));
        renderAlbum();
      }
    });
    copy.append(date, description, remove);
    card.append(image, copy);
    grid.append(card);
  });
}
document.getElementById("photo-input").addEventListener("change", event => {
  pendingFiles = [...event.target.files].filter(file => file.type.startsWith("image/"));
  if (!pendingFiles.length) return;
  openPhotoEditor(0);
});
function openPhotoEditor(index) {
  const file = pendingFiles[index];
  if (!file) { document.getElementById("photo-input").value = ""; return; }
  preview.src = URL.createObjectURL(file);
  dateInput.value = "";
  descriptionInput.value = "";
  modal.classList.add("open");
  modal.setAttribute("aria-hidden", "false");
  document.getElementById("save-photo").dataset.index = String(index);
}
function closeModal() {
  modal.classList.remove("open");
  modal.setAttribute("aria-hidden", "true");
  preview.removeAttribute("src");
  pendingFiles = [];
  document.getElementById("photo-input").value = "";
}
document.querySelectorAll("[data-close-modal]").forEach(button => button.addEventListener("click", closeModal));
document.getElementById("save-photo").addEventListener("click", async () => {
  const index = Number(document.getElementById("save-photo").dataset.index);
  const file = pendingFiles[index];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = async () => {
    try {
      await photoTransaction("readwrite", store => store.add({
        image: reader.result,
        date: dateInput.value,
        description: descriptionInput.value.trim()
      }));
      const nextIndex = index + 1;
      if (nextIndex < pendingFiles.length) openPhotoEditor(nextIndex);
      else { closeModal(); renderAlbum(); }
    } catch (error) {
      alert("This photo could not be saved. Try a smaller image or remove some older memories.");
    }
  };
  reader.readAsDataURL(file);
});

openDatabase().then(renderAlbum).catch(() => {
  emptyState.innerHTML = "<span>♡</span><strong>Album storage is unavailable.</strong><p>Please open this page in a modern browser.</p>";
});
