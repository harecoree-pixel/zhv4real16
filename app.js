import { firebaseConfig, ADMIN_UID } from "./config.js";
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore, collection, addDoc, doc, deleteDoc, onSnapshot, query, orderBy, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { getStorage, ref, uploadBytesResumable, getDownloadURL, deleteObject } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-storage.js";

const $ = id => document.getElementById(id);
const audio = $("audio");
let auth, db, storage, songs = [], currentIndex = -1, unsubscribe = null, isShuffle = false, repeatOne = false;

const configured = firebaseConfig.apiKey && !firebaseConfig.apiKey.startsWith("YOUR_") &&
  firebaseConfig.projectId && !firebaseConfig.projectId.startsWith("YOUR_");
if (configured) {
  const app = initializeApp(firebaseConfig);
  auth = getAuth(app); db = getFirestore(app); storage = getStorage(app);
  onAuthStateChanged(auth, user => {
    const isAdmin = !!user && user.uid === ADMIN_UID;
    $("authArea").classList.toggle("hidden", isAdmin);
    $("studioArea").classList.toggle("hidden", !isAdmin);
    if (user && !isAdmin) { signOut(auth); $("loginMessage").textContent = "This account is not authorised as the site admin."; }
    if (isAdmin) renderAdminList();
  });
  const q = query(collection(db, "songs"), orderBy("createdAt", "desc"));
  unsubscribe = onSnapshot(q, snap => {
    songs = snap.docs.map(d => ({ id:d.id, ...d.data() })).filter(s => s.published !== false);
    renderSongs();
    renderAdminList();
  }, err => showToast("Could not load songs: " + err.message));
} else {
  renderSongs();
  $("songGrid").innerHTML = `<div class="empty-state"><div class="empty-icon">♫</div><h3>Connect Firebase to launch your library.</h3><p>Add your Firebase settings in config.js, then publish this site.</p></div>`;
  $("loginMessage").textContent = "Firebase setup required — follow the README.";
}

function escapeHTML(value="") { return String(value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
function showToast(msg) { const t=$("toast"); t.textContent=msg; t.classList.add("show"); setTimeout(()=>t.classList.remove("show"),2600); }
function coverMarkup(song, cls="") { return song.coverUrl ? `<img class="${cls}" src="${escapeHTML(song.coverUrl)}" alt="">` : `<div class="cover-placeholder ${cls}">Z</div>`; }
function renderSongs() {
  const term = $("searchInput").value.trim().toLowerCase();
  const visible = songs.filter(s => [s.title,s.artist,s.album,s.genre].some(v => (v||"").toLowerCase().includes(term)));
  $("songCount").textContent = `${visible.length} TRACK${visible.length===1?"":"S"}`;
  $("sectionTitle").textContent = term ? "Search results" : "Freshly added";
  if (!visible.length) {
    $("songGrid").innerHTML = `<div class="empty-state"><div class="empty-icon">♫</div><h3>${term?"No tracks found.":"Your next favourite track is waiting."}</h3><p>${term?"Try another song or artist.":"Published songs will appear here."}</p></div>`;
    return;
  }
  $("songGrid").innerHTML = visible.map(s => {
    const idx=songs.findIndex(x=>x.id===s.id);
    return `<article class="song-card" data-index="${idx}" tabindex="0" aria-label="Play ${escapeHTML(s.title)}">
      <div class="cover-wrap">${coverMarkup(s)}<button class="card-play" data-play="${idx}" aria-label="Play">▶</button></div>
      <h3>${escapeHTML(s.title)}</h3><p>${escapeHTML(s.artist||"Unknown artist")}</p>
      ${s.genre?`<div class="genre">${escapeHTML(s.genre)}</div>`:""}
    </article>`;
  }).join("");
  document.querySelectorAll(".song-card").forEach(card => {
    card.addEventListener("click", e => { const i=Number(e.target.closest("[data-play]")?.dataset.play ?? card.dataset.index); playSong(i); });
    card.addEventListener("keydown", e => { if(e.key==="Enter"||e.key===" "){e.preventDefault();playSong(Number(card.dataset.index));} });
  });
}
function renderAdminList() {
  if (!$("adminTrackList")) return;
  $("adminTrackCount").textContent = songs.length;
  $("adminTrackList").innerHTML = songs.length ? songs.map(s=>`<div class="admin-track">
    ${s.coverUrl?`<img src="${escapeHTML(s.coverUrl)}" alt="">`:`<div class="tiny-cover">♫</div>`}
    <div class="track-info"><b>${escapeHTML(s.title)}</b><small>${escapeHTML(s.artist||"")}</small></div>
    <button data-delete="${escapeHTML(s.id)}">Delete</button>
  </div>`).join("") : `<p class="form-message">No published tracks yet.</p>`;
  document.querySelectorAll("[data-delete]").forEach(btn=>btn.addEventListener("click",()=>removeSong(btn.dataset.delete)));
}
function playSong(index) {
  if (!songs.length || !songs[index]) return;
  currentIndex=index; const s=songs[index];
  audio.src=s.audioUrl; audio.play().then(()=>{$("playBtn").textContent="Ⅱ";}).catch(()=>showToast("Playback could not start. Try again."));
  $("playerTitle").textContent=s.title; $("playerArtist").textContent=s.artist||"Unknown artist";
  $("playerCover").innerHTML=s.coverUrl?`<img src="${escapeHTML(s.coverUrl)}" alt="">`:"♫";
}
function togglePlay(){if(!audio.src){if(songs.length)playSong(0);return;}if(audio.paused)audio.play().then(()=>$("playBtn").textContent="Ⅱ");else{audio.pause();$("playBtn").textContent="▶";}}
function next(){if(!songs.length)return;let i=isShuffle?Math.floor(Math.random()*songs.length):(currentIndex+1)%songs.length;playSong(i);}
function previous(){if(audio.currentTime>3){audio.currentTime=0;return;}playSong((currentIndex-1+songs.length)%songs.length);}
function fmt(t){if(!Number.isFinite(t))return"0:00";return`${Math.floor(t/60)}:${String(Math.floor(t%60)).padStart(2,"0")}`;}

$("searchInput").addEventListener("input",renderSongs);
$("exploreBtn").addEventListener("click",()=>$("musicSection").scrollIntoView({behavior:"smooth"}));
document.querySelectorAll(".nav-item").forEach(btn=>btn.addEventListener("click",()=>{
  document.querySelectorAll(".nav-item").forEach(x=>x.classList.remove("active"));btn.classList.add("active");
  if(btn.dataset.view==="admin")openAdmin();else { $("musicSection").scrollIntoView({behavior:"smooth"});$("searchInput").value="";renderSongs(); }
}));
$("topAdminBtn").addEventListener("click",openAdmin);
$("closeAdmin").addEventListener("click",()=>$("adminPanel").classList.add("hidden"));
$("adminPanel").addEventListener("click",e=>{if(e.target===$("adminPanel"))$("adminPanel").classList.add("hidden");});
function openAdmin(){$("adminPanel").classList.remove("hidden");}
$("loginForm").addEventListener("submit",async e=>{
  e.preventDefault();if(!auth){$("loginMessage").textContent="Set up Firebase first. See README.md.";return;}
  $("loginMessage").textContent="Signing in…";
  try{await signInWithEmailAndPassword(auth,$("adminEmail").value,$("adminPassword").value);$("loginMessage").textContent="";}catch(err){$("loginMessage").textContent=err.message;}
});
$("logoutBtn").addEventListener("click",()=>signOut(auth));
$("uploadForm").addEventListener("submit",async e=>{
  e.preventDefault();if(!auth?.currentUser||auth.currentUser.uid!==ADMIN_UID){$("uploadMessage").textContent="Admin sign-in required.";return;}
  const file=$("audioFile").files[0], cover=$("coverFile").files[0];
  if(!file)return;
  if(file.size>100*1024*1024){$("uploadMessage").textContent="Audio file is over 100 MB.";return;}
  const btn=$("publishBtn");btn.disabled=true;$("uploadMessage").textContent="Preparing upload…";$("uploadProgress").classList.remove("hidden");
  const safeName=file.name.replace(/[^a-z0-9._-]/gi,"_");
  const audioPath=`songs/${Date.now()}_${safeName}`;
  try{
    const audioRef=ref(storage,audioPath);
    const task=uploadBytesResumable(audioRef,file);
    const audioUrl=await new Promise((resolve,reject)=>task.on("state_changed",snap=>{
      $("progressBar").style.width=(snap.bytesTransferred/snap.totalBytes*85)+"%";
      $("uploadMessage").textContent=`Uploading audio… ${Math.round(snap.bytesTransferred/snap.totalBytes*100)}%`;
    },reject,async()=>resolve(await getDownloadURL(task.snapshot.ref))));
    let coverUrl="",coverPath="";
    if(cover){
      coverPath=`covers/${Date.now()}_${cover.name.replace(/[^a-z0-9._-]/gi,"_")}`;
      const ct=uploadBytesResumable(ref(storage,coverPath),cover);
      coverUrl=await new Promise((resolve,reject)=>ct.on("state_changed",snap=>{
        $("progressBar").style.width=(85+snap.bytesTransferred/snap.totalBytes*15)+"%";
      },reject,async()=>resolve(await getDownloadURL(ct.snapshot.ref))));
    }
    await addDoc(collection(db,"songs"),{
      title:$("songTitle").value.trim(),artist:$("songArtist").value.trim(),
      album:$("songAlbum").value.trim(),genre:$("songGenre").value.trim(),
      audioUrl,coverUrl,audioPath,coverPath,published:true,createdAt:serverTimestamp(),
      uploadedBy:auth.currentUser.uid
    });
    $("uploadForm").reset();$("uploadMessage").textContent="Published! Your song is now visible to everyone.";
    $("progressBar").style.width="100%";showToast("Song published to ZHVSPACE.");
  }catch(err){$("uploadMessage").textContent="Upload failed: "+err.message;}
  finally{btn.disabled=false;setTimeout(()=>$("uploadProgress").classList.add("hidden"),1200);}
});
async function removeSong(id){
  if(!confirm("Delete this song from ZHVSPACE?"))return;
  const s=songs.find(x=>x.id===id);if(!s)return;
  try{
    await deleteDoc(doc(db,"songs",id));
    for(const p of [s.audioPath,s.coverPath].filter(Boolean)){try{await deleteObject(ref(storage,p));}catch(e){console.warn("Storage cleanup:",e);}}
    showToast("Song deleted.");
  }catch(err){showToast("Delete failed: "+err.message);}
}
$("playBtn").addEventListener("click",togglePlay);$("nextBtn").addEventListener("click",next);$("prevBtn").addEventListener("click",previous);
$("shuffleBtn").addEventListener("click",()=>{isShuffle=!isShuffle;$("shuffleBtn").style.color=isShuffle?"#c5adff":"";});
$("repeatBtn").addEventListener("click",()=>{repeatOne=!repeatOne;audio.loop=repeatOne;$("repeatBtn").style.color=repeatOne?"#c5adff":"";});
audio.addEventListener("play",()=>$("playBtn").textContent="Ⅱ");audio.addEventListener("pause",()=>$("playBtn").textContent="▶");
audio.addEventListener("timeupdate",()=>{$("currentTime").textContent=fmt(audio.currentTime);$("duration").textContent=fmt(audio.duration);if(audio.duration)$("seekBar").value=audio.currentTime/audio.duration*1000;});
$("seekBar").addEventListener("input",()=>{if(audio.duration)audio.currentTime=$("seekBar").value/1000*audio.duration;});
$("volumeBar").addEventListener("input",()=>audio.volume=Number($("volumeBar").value));audio.volume=.8;
audio.addEventListener("ended",()=>{if(!repeatOne)next();});
$("year").textContent=new Date().getFullYear();
