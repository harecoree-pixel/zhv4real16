import {
  Client,
  Account,
  Storage,
  TablesDB,
  ID,
  Query
} from "https://cdn.jsdelivr.net/npm/appwrite@21.0.0/+esm";

import {
  APPWRITE_ENDPOINT,
  APPWRITE_PROJECT_ID,
  DATABASE_ID,
  SONGS_TABLE_ID,
  MUSIC_BUCKET_ID,
  ADMIN_UID
} from "./config.js";

const $ = id => document.getElementById(id);
const audio = $("audio");

let client, account, storage, tablesDB;
let currentUser = null;
let songs = [];
let currentIndex = -1;
let isShuffle = false;
let repeatOne = false;

const configured = Boolean(
  APPWRITE_ENDPOINT &&
  APPWRITE_PROJECT_ID &&
  DATABASE_ID &&
  SONGS_TABLE_ID &&
  MUSIC_BUCKET_ID &&
  ADMIN_UID
);

if (configured) {
  client = new Client()
    .setEndpoint(APPWRITE_ENDPOINT)
    .setProject(APPWRITE_PROJECT_ID);

  account = new Account(client);
  storage = new Storage(client);
  tablesDB = new TablesDB(client);

  checkSession();
  loadSongs();
} else {
  renderSongs();
  $("songGrid").innerHTML = `<div class="empty-state"><div class="empty-icon">♫</div><h3>Connect Appwrite to launch your library.</h3><p>Check your Appwrite settings in config.js.</p></div>`;
  $("loginMessage").textContent = "Appwrite setup required — check config.js.";
}

function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}

function showToast(msg) {
  const t = $("toast");
  t.textContent = msg;
  t.classList.add("show");
  setTimeout(() => t.classList.remove("show"), 2600);
}

function fileView(fileId) {
  if (!fileId) return "";
  return storage.getFileView({
    bucketId: MUSIC_BUCKET_ID,
    fileId
  }).toString();
}

function normalizeSong(row) {
  return {
    ...row,
    id: row.$id,
    audioUrl: fileView(row.audioId),
    coverUrl: fileView(row.coverId)
  };
}

function coverMarkup(song, cls = "") {
  return song.coverUrl
    ? `<img class="${cls}" src="${escapeHTML(song.coverUrl)}" alt="">`
    : `<div class="cover-placeholder ${cls}">Z</div>`;
}

async function checkSession() {
  try {
    const user = await account.get();
    if (user.$id === ADMIN_UID) {
      currentUser = user;
      $("authArea").classList.add("hidden");
      $("studioArea").classList.remove("hidden");
      renderAdminList();
    } else {
      await account.deleteSession({ sessionId: "current" });
      $("authArea").classList.remove("hidden");
      $("studioArea").classList.add("hidden");
      $("loginMessage").textContent = "This account is not authorised as the site admin.";
    }
  } catch {
    currentUser = null;
    $("authArea").classList.remove("hidden");
    $("studioArea").classList.add("hidden");
  }
}

async function loadSongs() {
  try {
    const result = await tablesDB.listRows({
      databaseId: DATABASE_ID,
      tableId: SONGS_TABLE_ID,
      queries: [Query.orderDesc("$createdAt")],
      total: false
    });

    songs = result.rows
      .filter(row => row.published === true)
      .map(normalizeSong);

    renderSongs();
    renderAdminList();
  } catch (err) {
    console.error("Appwrite song loading error:", err);
    showToast("Could not load songs: " + err.message);
    $("songGrid").innerHTML = `<div class="empty-state"><div class="empty-icon">♫</div><h3>Could not load the music library.</h3><p>Check your Appwrite table and permissions.</p></div>`;
  }
}

function renderSongs() {
  const term = $("searchInput").value.trim().toLowerCase();
  const visible = songs.filter(s =>
    [s.title, s.artist, s.album, s.genre]
      .some(v => (v || "").toLowerCase().includes(term))
  );

  $("songCount").textContent = `${visible.length} TRACK${visible.length === 1 ? "" : "S"}`;
  $("sectionTitle").textContent = term ? "Search results" : "Freshly added";

  if (!visible.length) {
    $("songGrid").innerHTML = `<div class="empty-state"><div class="empty-icon">♫</div><h3>${term ? "No tracks found." : "Your next favourite track is waiting."}</h3><p>${term ? "Try another song or artist." : "Published songs will appear here."}</p></div>`;
    return;
  }

  $("songGrid").innerHTML = visible.map(s => {
    const idx = songs.findIndex(x => x.id === s.id);
    return `<article class="song-card" data-index="${idx}" tabindex="0" aria-label="Play ${escapeHTML(s.title)}">
      <div class="cover-wrap">${coverMarkup(s)}<button class="card-play" data-play="${idx}" aria-label="Play">▶</button></div>
      <h3>${escapeHTML(s.title)}</h3><p>${escapeHTML(s.artist || "Unknown artist")}</p>
      ${s.genre ? `<div class="genre">${escapeHTML(s.genre)}</div>` : ""}
    </article>`;
  }).join("");

  document.querySelectorAll(".song-card").forEach(card => {
    card.addEventListener("click", e => {
      const i = Number(e.target.closest("[data-play]")?.dataset.play ?? card.dataset.index);
      playSong(i);
    });
    card.addEventListener("keydown", e => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        playSong(Number(card.dataset.index));
      }
    });
  });
}

function renderAdminList() {
  if (!$("adminTrackList")) return;
  $("adminTrackCount").textContent = songs.length;
  $("adminTrackList").innerHTML = songs.length
    ? songs.map(s => `<div class="admin-track">
        ${s.coverUrl ? `<img src="${escapeHTML(s.coverUrl)}" alt="">` : `<div class="tiny-cover">♫</div>`}
        <div class="track-info"><b>${escapeHTML(s.title)}</b><small>${escapeHTML(s.artist || "")}</small></div>
        <button data-delete="${escapeHTML(s.id)}">Delete</button>
      </div>`).join("")
    : `<p class="form-message">No published tracks yet.</p>`;

  document.querySelectorAll("[data-delete]").forEach(btn =>
    btn.addEventListener("click", () => removeSong(btn.dataset.delete))
  );
}

function playSong(index) {
  if (!songs.length || !songs[index]) return;
  currentIndex = index;
  const s = songs[index];

  audio.src = s.audioUrl;
  audio.play()
    .then(() => { $("playBtn").textContent = "Ⅱ"; })
    .catch(() => showToast("Playback could not start. Try again."));

  $("playerTitle").textContent = s.title;
  $("playerArtist").textContent = s.artist || "Unknown artist";
  $("playerCover").innerHTML = s.coverUrl
    ? `<img src="${escapeHTML(s.coverUrl)}" alt="">`
    : "♫";
}

function togglePlay() {
  if (!audio.src) {
    if (songs.length) playSong(0);
    return;
  }
  if (audio.paused) audio.play().then(() => $("playBtn").textContent = "Ⅱ");
  else {
    audio.pause();
    $("playBtn").textContent = "▶";
  }
}

function next() {
  if (!songs.length) return;
  const i = isShuffle
    ? Math.floor(Math.random() * songs.length)
    : (currentIndex + 1) % songs.length;
  playSong(i);
}

function previous() {
  if (!songs.length) return;
  if (audio.currentTime > 3) {
    audio.currentTime = 0;
    return;
  }
  playSong((currentIndex - 1 + songs.length) % songs.length);
}

function fmt(t) {
  if (!Number.isFinite(t)) return "0:00";
  return `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
}

$("searchInput").addEventListener("input", renderSongs);
$("exploreBtn").addEventListener("click", () =>
  $("musicSection").scrollIntoView({ behavior: "smooth" })
);

document.querySelectorAll(".nav-item").forEach(btn => btn.addEventListener("click", () => {
  document.querySelectorAll(".nav-item").forEach(x => x.classList.remove("active"));
  btn.classList.add("active");
  if (btn.dataset.view === "admin") openAdmin();
  else {
    $("musicSection").scrollIntoView({ behavior: "smooth" });
    $("searchInput").value = "";
    renderSongs();
  }
}));

$("topAdminBtn").addEventListener("click", openAdmin);
$("closeAdmin").addEventListener("click", () => $("adminPanel").classList.add("hidden"));
$("adminPanel").addEventListener("click", e => {
  if (e.target === $("adminPanel")) $("adminPanel").classList.add("hidden");
});

function openAdmin() {
  $("adminPanel").classList.remove("hidden");
}

$("loginForm").addEventListener("submit", async e => {
  e.preventDefault();
  $("loginMessage").textContent = "Signing in…";

  try {
    await account.createEmailPasswordSession({
      email: $("adminEmail").value,
      password: $("adminPassword").value
    });

    const user = await account.get();
    if (user.$id !== ADMIN_UID) {
      await account.deleteSession({ sessionId: "current" });
      $("loginMessage").textContent = "This account is not authorised as the site admin.";
      return;
    }

    currentUser = user;
    $("loginMessage").textContent = "";
    $("authArea").classList.add("hidden");
    $("studioArea").classList.remove("hidden");
    renderAdminList();
    showToast("Welcome to ZHVSPACE Studio.");
  } catch (err) {
    $("loginMessage").textContent = err.message;
  }
});

$("logoutBtn").addEventListener("click", async () => {
  try {
    await account.deleteSession({ sessionId: "current" });
  } catch (err) {
    console.warn("Sign-out:", err);
  }
  currentUser = null;
  $("authArea").classList.remove("hidden");
  $("studioArea").classList.add("hidden");
});

$("uploadForm").addEventListener("submit", async e => {
  e.preventDefault();

  if (!currentUser || currentUser.$id !== ADMIN_UID) {
    $("uploadMessage").textContent = "Admin sign-in required.";
    return;
  }

  const file = $("audioFile").files[0];
  const cover = $("coverFile").files[0];
  if (!file) return;

  if (file.size > 100 * 1024 * 1024) {
    $("uploadMessage").textContent = "Audio file is over 100 MB.";
    return;
  }

  const btn = $("publishBtn");
  btn.disabled = true;
  $("uploadMessage").textContent = "Preparing upload…";
  $("uploadProgress").classList.remove("hidden");

  let audioId = "";
  let coverId = "";

  try {
    audioId = ID.unique();
    await storage.createFile({
      bucketId: MUSIC_BUCKET_ID,
      fileId: audioId,
      file,
      onProgress: progress => {
        $("progressBar").style.width = (progress.progress * 0.85) + "%";
        $("uploadMessage").textContent = `Uploading audio… ${Math.round(progress.progress)}%`;
      }
    });

    if (cover) {
      coverId = ID.unique();
      await storage.createFile({
        bucketId: MUSIC_BUCKET_ID,
        fileId: coverId,
        file: cover,
        onProgress: progress => {
          $("progressBar").style.width = (85 + progress.progress * 0.15) + "%";
        }
      });
    }

    await tablesDB.createRow({
      databaseId: DATABASE_ID,
      tableId: SONGS_TABLE_ID,
      rowId: ID.unique(),
      data: {
        title: $("songTitle").value.trim(),
        artist: $("songArtist").value.trim(),
        album: $("songAlbum").value.trim(),
        genre: $("songGenre").value.trim(),
        audioId,
        coverId,
        published: true,
        plays: 0
      }
    });

    $("uploadForm").reset();
    $("uploadMessage").textContent = "Published! Your song is now visible to everyone.";
    $("progressBar").style.width = "100%";
    showToast("Song published to ZHVSPACE.");
    await loadSongs();
  } catch (err) {
    console.error("Appwrite upload error:", err);
    $("uploadMessage").textContent = "Upload failed: " + err.message;

    // Remove partially uploaded files if publishing did not complete.
    for (const fileId of [audioId, coverId].filter(Boolean)) {
      try {
        await storage.deleteFile({ bucketId: MUSIC_BUCKET_ID, fileId });
      } catch (cleanupError) {
        console.warn("Upload cleanup:", cleanupError);
      }
    }
  } finally {
    btn.disabled = false;
    setTimeout(() => $("uploadProgress").classList.add("hidden"), 1200);
  }
});

async function removeSong(id) {
  if (!confirm("Delete this song from ZHVSPACE?")) return;
  const s = songs.find(x => x.id === id);
  if (!s) return;

  try {
    await tablesDB.deleteRow({
      databaseId: DATABASE_ID,
      tableId: SONGS_TABLE_ID,
      rowId: id
    });

    for (const fileId of [s.audioId, s.coverId].filter(Boolean)) {
      try {
        await storage.deleteFile({ bucketId: MUSIC_BUCKET_ID, fileId });
      } catch (err) {
        console.warn("Storage cleanup:", err);
      }
    }

    songs = songs.filter(x => x.id !== id);
    renderSongs();
    renderAdminList();
    showToast("Song deleted.");
  } catch (err) {
    showToast("Delete failed: " + err.message);
  }
}

$("playBtn").addEventListener("click", togglePlay);
$("nextBtn").addEventListener("click", next);
$("prevBtn").addEventListener("click", previous);

$("shuffleBtn").addEventListener("click", () => {
  isShuffle = !isShuffle;
  $("shuffleBtn").style.color = isShuffle ? "#c5adff" : "";
});

$("repeatBtn").addEventListener("click", () => {
  repeatOne = !repeatOne;
  audio.loop = repeatOne;
  $("repeatBtn").style.color = repeatOne ? "#c5adff" : "";
});

audio.addEventListener("play", () => $("playBtn").textContent = "Ⅱ");
audio.addEventListener("pause", () => $("playBtn").textContent = "▶");
audio.addEventListener("timeupdate", () => {
  $("currentTime").textContent = fmt(audio.currentTime);
  $("duration").textContent = fmt(audio.duration);
  if (audio.duration) $("seekBar").value = audio.currentTime / audio.duration * 1000;
});
$("seekBar").addEventListener("input", () => {
  if (audio.duration) audio.currentTime = $("seekBar").value / 1000 * audio.duration;
});
$("volumeBar").addEventListener("input", () => audio.volume = Number($("volumeBar").value));
audio.volume = 0.8;
audio.addEventListener("ended", () => {
  if (!repeatOne) next();
});

$("year").textContent = new Date().getFullYear();
