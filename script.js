const screens = [...document.querySelectorAll(".screen")];
const audios = [...document.querySelectorAll("audio")];

function showScreen(id) {
  screens.forEach(screen => screen.classList.toggle("active", screen.id === id));
  audios.forEach(audio => { audio.pause(); audio.currentTime = 0; });
  document.querySelectorAll(".play-button").forEach(button => button.textContent = "▶");
  window.scrollTo({ top: 0, behavior: "smooth" });
}
document.querySelectorAll("[data-go]").forEach(button => {
  button.addEventListener("click", () => showScreen(button.dataset.go));
});

document.querySelectorAll(".play-button").forEach(button => {
  button.addEventListener("click", async () => {
    const audio = document.getElementById(button.dataset.audio);
    if (!audio) return;
    if (audio.paused) {
      audios.forEach(other => { if (other !== audio) { other.pause(); other.currentTime = 0; } });
      document.querySelectorAll(".play-button").forEach(other => other.textContent = "▶");
      try {
        await audio.play();
        button.textContent = "Ⅱ";
      } catch (error) {
        const hint = document.getElementById(audio.id === "song-one" ? "audio-hint-one" : "audio-hint-two");
        if (hint) hint.textContent = "Song file not found yet. Add the MP3 to the assets folder in the repository.";
      }
    } else {
      audio.pause();
      button.textContent = "▶";
    }
  });
  const audio = document.getElementById(button.dataset.audio);
  audio.addEventListener("ended", () => { button.textContent = "▶"; });
});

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
