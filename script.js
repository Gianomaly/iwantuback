const screens = [...document.querySelectorAll(".screen")];
const siteAudio = document.getElementById("site-audio");
siteAudio.volume = 0.02;
const volumeSlider = document.getElementById("volume-slider");
const volumeValue = document.getElementById("volume-value");

function setMusicVolume(value) {
  const percent = Math.max(1, Math.min(100, Number(value)));
  siteAudio.volume = percent / 100;
  volumeSlider.value = String(percent);
  volumeValue.textContent = percent + "%";
  try { localStorage.setItem("iwantuback-music-volume", String(percent / 100)); } catch (error) {}
}
try {
  const savedVolume = localStorage.getItem("iwantuback-music-volume");
  setMusicVolume(savedVolume !== null ? Number(savedVolume) * 100 : 2);
} catch (error) { setMusicVolume(2); }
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
    try { await siteAudio.play(); musicStartedByVisitor = true; updatePlayButtons(true); }
    catch (error) { updatePlayButtons(false); }
  } else updatePlayButtons(false);
}
document.addEventListener("pointerdown", event => {
  if (!(event.target instanceof Element) || event.target.closest(".play-button") || musicStartedByVisitor) return;
  const activeScreen = document.querySelector(".screen.active");
  if (activeScreen && tracks[activeScreen.id]) {
    musicStartedByVisitor = true;
    switchTrack(activeScreen.id, true);
  }
});
function showScreen(id) {
  screens.forEach(screen => screen.classList.toggle("active", screen.id === id));
  switchTrack(id);
  window.scrollTo({ top: 0, behavior: "smooth" });
}
document.querySelectorAll("[data-go]").forEach(button => button.addEventListener("click", () => showScreen(button.dataset.go)));
document.querySelectorAll(".play-button").forEach(button => button.addEventListener("click", async () => {
  const track = tracks[button.dataset.track];
  if (!track) return;
  if (currentTrack !== track) { currentTrack = track; siteAudio.src = track; siteAudio.load(); }
  if (siteAudio.paused) {
    try { await siteAudio.play(); musicStartedByVisitor = true; updatePlayButtons(true); }
    catch (error) { updatePlayButtons(false); alert("This song couldn't be played. Please check that its MP3 file is uploaded in the assets folder."); }
  } else { siteAudio.pause(); updatePlayButtons(false); }
}));
siteAudio.addEventListener("ended", () => updatePlayButtons(false));
siteAudio.addEventListener("pause", () => updatePlayButtons(false));
siteAudio.addEventListener("play", () => updatePlayButtons(true));

// Private shared album powered by Supabase.
const SUPABASE_URL = "https://hhzjobcqavhubhyfehvo.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_dSlbFeaT0WH8sU24an-1gg_QuZjNLla";
const ALLOWED_USERS = [
  "a6537d99-20ad-4f24-88e2-4b87f9266561",
  "f76b8399-6b8b-4785-a189-54755da66356"
];
const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
const grid = document.getElementById("album-grid");
const emptyState = document.getElementById("empty-state");
const lightbox = document.getElementById("photo-lightbox");
const lightboxImage = document.getElementById("lightbox-image");
const lightboxCaption = document.getElementById("lightbox-caption");
const lightboxClose = document.getElementById("lightbox-close");
const lightboxPrev = document.getElementById("lightbox-prev");
const lightboxNext = document.getElementById("lightbox-next");
let lightboxMemories = [];
let lightboxIndex = 0;
const modal = document.getElementById("photo-modal");
const preview = document.getElementById("photo-preview");
const descriptionInput = document.getElementById("photo-description");
const authPanel = document.getElementById("album-auth");
const privateAlbum = document.getElementById("album-private");
const authForm = document.getElementById("album-login-form");
const authStatus = document.getElementById("auth-status");
const loginButton = document.getElementById("album-login-button");
let pendingFiles = [];
let activeUser = null;

function formatDate(value) {
  if (!value) return "A day to remember";
  return new Date(value + "T00:00:00").toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });
}
function setAuthStatus(message, isError = false) {
  authStatus.textContent = message;
  authStatus.classList.toggle("error", isError);
}
function showAlbumAccess(isSignedIn) {
  authPanel.hidden = isSignedIn;
  privateAlbum.hidden = !isSignedIn;
}
let albumRenderVersion = 0;
async function renderAlbum() {
  if (!activeUser) return;
  const renderVersion = ++albumRenderVersion;
  const result = await supabaseClient.from("memories")
    .select("id, storage_path, description, uploaded_by, created_at")
    .order("created_at", { ascending: false });
  if (renderVersion !== albumRenderVersion) return;
  if (result.error) { setAuthStatus(result.error.message, true); return; }
  const memories = result.data || [];
  lightboxMemories = [];
  grid.querySelectorAll(".memory-card").forEach(card => card.remove());
  emptyState.style.display = memories.length ? "none" : "block";
  for (const memory of memories) {
    if (renderVersion !== albumRenderVersion) return;
    const signedResult = await supabaseClient.storage.from("memories").createSignedUrl(memory.storage_path, 3600);
    if (renderVersion !== albumRenderVersion) return;
    if (signedResult.error) continue;
    const card = document.createElement("article");
    card.className = "memory-card";
    const photoButton = document.createElement("button");
    photoButton.type = "button";
    photoButton.className = "memory-photo-button";
    photoButton.setAttribute("aria-label", "View photo: " + (memory.description || "Saved memory"));
    const image = document.createElement("img");
    image.src = signedResult.data.signedUrl;
    image.alt = memory.description || "A saved memory";
    const photoIndex = lightboxMemories.push({ url: signedResult.data.signedUrl, description: memory.description || "A little moment worth keeping." }) - 1;
    photoButton.addEventListener("click", () => openLightbox(photoIndex));
    photoButton.append(image);
    const copy = document.createElement("div");
    copy.className = "memory-copy";
    const description = document.createElement("p");
    description.className = "memory-description";
    description.textContent = memory.description || "A little moment worth keeping.";
    const remove = document.createElement("button");
    remove.className = "delete-memory";
    remove.textContent = "Remove memory";
    remove.addEventListener("click", async () => {
      if (!confirm("Remove this memory for both of you?")) return;
      const storageRemoval = await supabaseClient.storage.from("memories").remove([memory.storage_path]);
      if (storageRemoval.error) { alert("The photo couldn't be removed: " + storageRemoval.error.message); return; }
      const rowRemoval = await supabaseClient.from("memories").delete().eq("id", memory.id);
      if (rowRemoval.error) { alert("The memory details couldn't be removed: " + rowRemoval.error.message); return; }
      await renderAlbum();
    });
    copy.append(description, remove);
    card.append(photoButton, copy);
    grid.append(card);
  }
}
function showAlbumAccess(isSignedIn) {
  authPanel.hidden = isSignedIn;
  privateAlbum.hidden = !isSignedIn;
}

function showLightboxPhoto() {
  const memory = lightboxMemories[lightboxIndex];
  if (!memory) return;
  lightboxImage.src = memory.url;
  lightboxCaption.textContent = memory.description;
  lightboxPrev.disabled = lightboxIndex <= 0;
  lightboxNext.disabled = lightboxIndex >= lightboxMemories.length - 1;
}
function openLightbox(index) {
  if (!lightboxMemories.length) return;
  lightboxIndex = index;
  showLightboxPhoto();
  lightbox.classList.add("open");
  lightbox.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";
  lightboxClose.focus();
}
function closeLightbox() {
  lightbox.classList.remove("open");
  lightbox.setAttribute("aria-hidden", "true");
  lightboxImage.removeAttribute("src");
  document.body.style.overflow = "";
}
lightboxClose.addEventListener("click", closeLightbox);
lightboxPrev.addEventListener("click", () => { if (lightboxIndex > 0) { lightboxIndex--; showLightboxPhoto(); } });
lightboxNext.addEventListener("click", () => { if (lightboxIndex < lightboxMemories.length - 1) { lightboxIndex++; showLightboxPhoto(); } });
lightbox.addEventListener("click", event => { if (event.target === lightbox) closeLightbox(); });
document.addEventListener("keydown", event => {
  if (!lightbox.classList.contains("open")) return;
  if (event.key === "Escape") closeLightbox();
  if (event.key === "ArrowLeft" && lightboxIndex > 0) { lightboxIndex--; showLightboxPhoto(); }
  if (event.key === "ArrowRight" && lightboxIndex < lightboxMemories.length - 1) { lightboxIndex++; showLightboxPhoto(); }
});

async function checkAlbumSession() {
  const sessionResult = await supabaseClient.auth.getSession();
  if (sessionResult.error) throw sessionResult.error;
  const user = sessionResult.data.session ? sessionResult.data.session.user : null;
  if (user && !ALLOWED_USERS.includes(user.id)) {
    await supabaseClient.auth.signOut();
    activeUser = null;
    showAlbumAccess(false);
    setAuthStatus("This account isn't allowed to access our private album.", true);
    return;
  }
  activeUser = user;
  showAlbumAccess(Boolean(user));
  if (user) await renderAlbum();
}
authForm.addEventListener("submit", async event => {
  event.preventDefault();
  loginButton.disabled = true;
  setAuthStatus("Opening your album...");
  try {
    const signIn = await supabaseClient.auth.signInWithPassword({
      email: document.getElementById("album-email").value.trim(),
      password: document.getElementById("album-password").value
    });
    if (signIn.error) throw signIn.error;
    if (!ALLOWED_USERS.includes(signIn.data.user.id)) {
      await supabaseClient.auth.signOut();
      throw new Error("This account isn't allowed to access our private album.");
    }
    activeUser = signIn.data.user;
    showAlbumAccess(true);
    setAuthStatus("");
    await renderAlbum();
  } catch (error) {
    setAuthStatus(error.message || "We couldn't sign you in. Please check your details.", true);
  } finally { loginButton.disabled = false; }
});
document.getElementById("album-logout").addEventListener("click", async () => {
  await supabaseClient.auth.signOut();
  activeUser = null;
  grid.querySelectorAll(".memory-card").forEach(card => card.remove());
  showAlbumAccess(false);
  setAuthStatus("You've safely signed out.");
});
supabaseClient.auth.onAuthStateChange((_event, session) => {
  const user = session ? session.user : null;
  if (!user) { activeUser = null; showAlbumAccess(false); return; }
  if (!ALLOWED_USERS.includes(user.id)) { supabaseClient.auth.signOut(); return; }
  activeUser = user;
  showAlbumAccess(true);
  setTimeout(() => renderAlbum(), 0);
});
document.getElementById("photo-input").addEventListener("change", event => {
  pendingFiles = Array.from(event.target.files).filter(file => file.type.startsWith("image/"));
  if (pendingFiles.length) openPhotoEditor(0);
});
function openPhotoEditor(index) {
  const file = pendingFiles[index];
  if (!file) { document.getElementById("photo-input").value = ""; return; }
  preview.src = URL.createObjectURL(file);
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
  if (!file || !activeUser) return;
  const saveButton = document.getElementById("save-photo");
  saveButton.disabled = true;
  saveButton.textContent = "Saving...";
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const storagePath = activeUser.id + "/" + crypto.randomUUID() + "-" + safeName;
  try {
    const upload = await supabaseClient.storage.from("memories").upload(storagePath, file, { contentType: file.type, upsert: false });
    if (upload.error) throw upload.error;
    const insert = await supabaseClient.from("memories").insert({
      storage_path: storagePath,
      description: descriptionInput.value.trim(),
      uploaded_by: activeUser.id
    });
    if (insert.error) {
      await supabaseClient.storage.from("memories").remove([storagePath]);
      throw insert.error;
    }
    if (index + 1 < pendingFiles.length) openPhotoEditor(index + 1);
    else { closeModal(); await renderAlbum(); }
  } catch (error) {
    alert("This photo couldn't be saved: " + (error.message || "Please try again."));
  } finally {
    saveButton.disabled = false;
    saveButton.innerHTML = 'Save memory <span>♡</span>';
  }
});
checkAlbumSession().catch(error => {
  showAlbumAccess(false);
  setAuthStatus("The album couldn't connect: " + error.message, true);
});
