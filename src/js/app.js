/* =========================================================
   IG Unfollow Tracker — app.js
   ========================================================= */
'use strict';

// ── SVG SNIPPETS ───────────────────────────────────────────
const SVG = {
  favOn:  `<svg viewBox="0 0 24 24" fill="var(--gold)" stroke="var(--gold)" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`,
  favOff: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`,
  undo:   `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`,
  ext:    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>`,
  check:  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`,
};

// ── STATE ──────────────────────────────────────────────────
let allNonFollowers = [];
let mode = 'zip';
let followingContent = null, followersContent = null;
let followingValid   = false, followersValid   = false;
let zipFollowing     = null,  zipFollowers     = [],    zipValid = false;

// ── THEME & STORAGE ────────────────────────────────────────
(function initApp() {
  applyTheme(localStorage.getItem('ig_theme') || 'dark');
  // Año dinámico para el footer
  const yearEl = document.getElementById('currentYear');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  // Solicitar persistencia al navegador si está disponible para proteger localStorage
  if (navigator.storage && navigator.storage.persist) {
    navigator.storage.persist().catch(() => {});
  }
})();

function applyTheme(t) {
  document.documentElement.setAttribute('data-theme', t);
  document.getElementById('iconSun').style.display  = t === 'dark'  ? '' : 'none';
  document.getElementById('iconMoon').style.display = t === 'light' ? '' : 'none';
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) metaTheme.content = t === 'dark' ? '#111120' : '#ffffff';
}

function toggleTheme() {
  const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
  applyTheme(next);
  localStorage.setItem('ig_theme', next);
}

// ── MODE SWITCH ────────────────────────────────────────────
function setMode(m) {
  mode = m;
  // Precargar JSZip en segundo plano al elegir el modo ZIP, para que
  // ya esté listo cuando el usuario suelte el archivo.
  if (m === 'zip') loadJSZip().catch(() => {});
  document.getElementById('modeZipBtn').classList.toggle('active',   m === 'zip');
  document.getElementById('modeFilesBtn').classList.toggle('active', m === 'files');
  document.getElementById('zipPanel').style.display   = m === 'zip'   ? '' : 'none';
  document.getElementById('filesPanel').style.display = m === 'files' ? '' : 'none';
  checkReady();
}

// ── JSZIP BAJO DEMANDA ─────────────────────────────────────
// JSZip (~100 KB) solo hace falta si se importa un .zip; cargarlo
// siempre bloqueaba el primer pintado también en modo HTML.
let jsZipPromise = null;
function loadJSZip() {
  if (window.JSZip) return Promise.resolve(window.JSZip);
  if (!jsZipPromise) {
    jsZipPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js';
      script.onload = () => resolve(window.JSZip);
      script.onerror = () => {
        jsZipPromise = null; // permitir reintentar en la siguiente subida
        script.remove();
        reject(new Error('No se pudo cargar el lector de ZIP. Comprueba tu conexión e inténtalo de nuevo.'));
      };
      document.head.appendChild(script);
    });
  }
  return jsZipPromise;
}

// ── ZIP DROP ZONE ──────────────────────────────────────────
const dropZip   = document.getElementById('dropZip');
const fileZip   = document.getElementById('fileZip');
const zipStatus = document.getElementById('zipStatus');
const zipLoader = document.getElementById('zipLoader');

fileZip.addEventListener('change', () => { if (fileZip.files[0]) handleZip(fileZip.files[0]); });

['dragover', 'dragleave', 'drop'].forEach(evt => {
  dropZip.addEventListener(evt, e => {
    e.preventDefault();
    if (evt === 'dragover')  dropZip.classList.add('over');
    if (evt === 'dragleave') dropZip.classList.remove('over');
    if (evt === 'drop') {
      dropZip.classList.remove('over');
      if (e.dataTransfer.files[0]) handleZip(e.dataTransfer.files[0]);
    }
  });
});

async function handleZip(file) {
  zipValid = false; zipFollowing = null; zipFollowers = [];
  setZipState('loading');
  try {
    if (!file.name.toLowerCase().endsWith('.zip')) throw new Error('El archivo debe ser un .zip exportado de Instagram.');
    const JSZip = await loadJSZip();
    const zip = await JSZip.loadAsync(file);

    const findFile = name => {
      const key = Object.keys(zip.files).find(k =>
        k.toLowerCase().endsWith('/' + name.toLowerCase()) || k.toLowerCase() === name.toLowerCase()
      );
      return key ? zip.files[key] : null;
    };

    const fwEntry = findFile('following.html');
    const followerEntries = Object.values(zip.files)
      .filter(entry => !entry.dir && /(?:^|\/)followers_\d+\.html$/i.test(entry.name))
      .sort((a, b) => {
        const indexA = Number(a.name.match(/followers_(\d+)\.html$/i)[1]);
        const indexB = Number(b.name.match(/followers_(\d+)\.html$/i)[1]);
        return indexA - indexB;
      });

    if (!fwEntry) throw new Error('No se encontró "following.html" dentro del ZIP.');
    if (followerEntries.length === 0) throw new Error('No se encontraron archivos "followers_N.html" dentro del ZIP.');

    zipFollowing = await fwEntry.async('text');
    zipFollowers = await Promise.all(followerEntries.map(entry => entry.async('text')));
    zipValid = true;
    setZipState('ok', `✓ ${file.name} — ${followerEntries.length} archivo(s) de seguidores encontrado(s)`);
  } catch (err) {
    setZipState('err', `✕ ${err.message}`);
  }
  checkReady();
}

function setZipState(state, msg) {
  zipLoader.classList.toggle('visible', state === 'loading');
  dropZip.classList.remove('ok', 'err');
  zipStatus.className = 'drop-status';
  if (state === 'ok')  { dropZip.classList.add('ok');  zipStatus.classList.add('ok');  }
  if (state === 'err') { dropZip.classList.add('err'); zipStatus.classList.add('err'); }
  zipStatus.textContent = msg || '';
}

// ── FILE DROP ZONES ────────────────────────────────────────
setupFileDrop('fileFollowing', 'dropFollowing', 'nameFollowing', 'hintFollowing', 'following.html', (c, v) => {
  followingContent = c; followingValid = v; checkReady();
});
setupFileDrop('fileFollowers', 'dropFollowers', 'nameFollowers', 'hintFollowers', 'followers_1.html', (c, v) => {
  followersContent = c; followersValid = v; checkReady();
});

function setupFileDrop(inputId, dropId, nameId, hintId, expectedName, cb) {
  const input  = document.getElementById(inputId);
  const drop   = document.getElementById(dropId);
  const nameEl = document.getElementById(nameId);
  const hintEl = document.getElementById(hintId);

  function handle(file) {
    drop.classList.remove('ok', 'err');
    if (file.name !== expectedName) {
      nameEl.innerHTML = `✕ Nombre incorrecto: "${escHtml(file.name)}"`;
      hintEl.textContent = `Se esperaba: ${expectedName}`;
      drop.classList.add('err');
      cb(null, false); return;
    }
    const reader = new FileReader();
    reader.onload = e => {
      nameEl.innerHTML = `✓ ${escHtml(file.name)}`;
      hintEl.textContent = 'Archivo cargado correctamente';
      drop.classList.add('ok');
      cb(e.target.result, true);
    };
    reader.readAsText(file, 'utf-8');
  }

  input.addEventListener('change', () => { if (input.files[0]) handle(input.files[0]); });
  ['dragover', 'dragleave', 'drop'].forEach(evt => {
    drop.addEventListener(evt, e => {
      e.preventDefault();
      if (evt === 'dragover')  drop.classList.add('over');
      if (evt === 'dragleave') drop.classList.remove('over');
      if (evt === 'drop') {
        drop.classList.remove('over');
        if (e.dataTransfer.files[0]) handle(e.dataTransfer.files[0]);
      }
    });
  });
}

function checkReady() {
  document.getElementById('submitBtn').disabled = !(
    mode === 'zip' ? zipValid : (followingValid && followersValid)
  );
}

// ── PARSE HTML ────────────────────────────────────────────
function extractUsers(html) {
  const users = new Set();
  const re = /href="https:\/\/www\.instagram\.com\/(?:_u\/)?([^"/?#]+)"/g;
  let m;
  while ((m = re.exec(html)) !== null) {
    const u = m[1].trim().toLowerCase();
    if (u && !u.startsWith('__deleted__')) users.add(u);
  }
  return users;
}

// ── PROCESS ───────────────────────────────────────────────
function processData() {
  hideError();
  const fw = mode === 'zip' ? zipFollowing : followingContent;
  const followerPages = mode === 'zip' ? zipFollowers : [followersContent];

  const following = extractUsers(fw);
  const followers = new Set();
  for (const page of followerPages) {
    for (const user of extractUsers(page)) followers.add(user);
  }

  if (following.size === 0) { showError('No se encontraron usuarios en el archivo following.html.'); return; }
  if (followers.size === 0) { showError('No se encontraron usuarios en los archivos followers_N.html.'); return; }

  allNonFollowers = [...following].filter(u => !followers.has(u)).sort();

  localStorage.setItem('ig_data', JSON.stringify({
    nonFollowers: allNonFollowers,
    followingCount: following.size,
    followersCount: followers.size,
    importedAt: new Date().toISOString()
  }));

  showResults(following.size, followers.size);
}

function showError(msg) {
  const el = document.getElementById('errorMsg');
  document.getElementById('errorText').textContent = msg;
  el.classList.remove('hidden');
}
function hideError() {
  document.getElementById('errorMsg').classList.add('hidden');
}

// ── RESULTS ───────────────────────────────────────────────
function showResults(followingCount, followersCount) {
  document.getElementById('statFollowing').textContent = followingCount;
  document.getElementById('statFollowers').textContent = followersCount;
  buildUnfList();
  document.getElementById('uploadScreen').style.display = 'none';
  document.getElementById('resultsScreen').style.display = 'block';
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function goBack() {
  localStorage.removeItem('ig_data');
  followingContent = null; followersContent = null;
  followingValid = false;  followersValid = false;
  zipFollowing = null;     zipFollowers = []; zipValid = false;
  allNonFollowers = [];

  // Reset upload UI
  document.getElementById('dropZip').classList.remove('ok', 'err');
  document.getElementById('zipStatus').className = 'drop-status';
  ['dropFollowing', 'dropFollowers'].forEach(id =>
    document.getElementById(id).classList.remove('ok', 'err', 'over')
  );
  document.getElementById('nameFollowing').innerHTML = 'Arrastra o <strong>selecciona</strong>';
  document.getElementById('nameFollowers').innerHTML = 'Arrastra o <strong>selecciona</strong>';
  document.getElementById('hintFollowing').textContent = 'Archivo: following.html';
  document.getElementById('hintFollowers').textContent = 'Archivo: followers_1.html';
  document.getElementById('submitBtn').disabled = true;
  hideError();

  document.getElementById('resultsScreen').style.display = 'none';
  document.getElementById('uploadScreen').style.display = '';
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ── BUILD USER ROW ─────────────────────────────────────────
function makeRow(user, isFav, isDone, forFavList) {
  const url = `https://www.instagram.com/${encodeURIComponent(user)}/`;
  const initial = user[0]?.toUpperCase() ?? '?';
  const favLabel = isFav ? 'Quitar de favoritos' : 'Marcar como favorito';
  const row = document.createElement('div');
  row.className = 'user-row' + (isDone ? ' done' : '') + (isFav ? ' is-fav' : '');
  row.dataset.user = user;

  row.innerHTML = `
    <div class="avatar" aria-hidden="true">${escHtml(initial)}</div>
    <span class="username">${escHtml(user)}</span>
    <button class="row-btn fav-btn" title="${favLabel}" aria-label="${favLabel}: ${escHtml(user)}" onclick="toggleFav(this)">
      ${isFav ? SVG.favOn : SVG.favOff}
    </button>
    ${!forFavList ? `<button class="row-btn undo-btn" title="Deshacer visita" aria-label="Deshacer visita: ${escHtml(user)}" onclick="undoDone(this)">${SVG.undo}</button>` : ''}
    <a href="${url}" target="_blank" rel="noopener noreferrer" class="open-btn" aria-label="Abrir perfil de ${escHtml(user)} en Instagram"
       ${!forFavList ? 'onclick="markDone(this)"' : ''}>
      ${isDone ? SVG.check : SVG.ext}
      <span class="open-label">${isDone ? 'Hecho' : 'Perfil'}</span>
    </a>
  `;
  return row;
}

// ── BUILD LISTS ────────────────────────────────────────────
function buildUnfList() {
  const list    = document.getElementById('listUnf');
  list.innerHTML = '';
  // Set: comprobaciones O(1) en vez de includes() sobre arrays,
  // que con miles de cuentas volvía el filtrado cuadrático.
  const favs    = new Set(getLS('ig_favs'));
  const visited = new Set(getLS('ig_visited'));

  const pending = allNonFollowers.filter(u => !visited.has(u) && !favs.has(u));
  const done    = allNonFollowers.filter(u =>  visited.has(u) && !favs.has(u));

  // DocumentFragment: una sola inserción en el DOM en vez de una por fila.
  const fragment = document.createDocumentFragment();
  [...pending, ...done].forEach(user => {
    fragment.appendChild(makeRow(user, false, visited.has(user), false));
  });
  list.appendChild(fragment);

  rebuildFavList();
  updateCounts();
}

function rebuildFavList() {
  const favs  = getLS('ig_favs');
  const list  = document.getElementById('listFav');
  const empty = document.getElementById('emptyFav');
  list.innerHTML = '';

  if (favs.length === 0) { empty.style.display = ''; return; }
  empty.style.display = 'none';
  const fragment = document.createDocumentFragment();
  favs.forEach(user => fragment.appendChild(makeRow(user, true, false, true)));
  list.appendChild(fragment);
}

// ── TOGGLE FAV ────────────────────────────────────────────
function toggleFav(btn) {
  const row  = btn.closest('.user-row');
  const user = row.dataset.user;
  const favs = getLS('ig_favs');

  if (favs.includes(user)) {
    // Remove from favs → rebuild unf list so they reappear
    favs.splice(favs.indexOf(user), 1);
    setLS('ig_favs', favs);
    buildUnfList();
  } else {
    // Add to favs
    favs.push(user);
    setLS('ig_favs', favs);
    // Clear visited state if they were marked done
    const visited = getLS('ig_visited');
    const vi = visited.indexOf(user);
    if (vi !== -1) { visited.splice(vi, 1); setLS('ig_visited', visited); }
    // Hide in unf list (excludes on next rebuild)
    const mainRow = document.querySelector(`#listUnf .user-row[data-user="${CSS.escape(user)}"]`);
    if (mainRow) mainRow.style.display = 'none';
    rebuildFavList();
    updateCounts();
  }
}

// ── MARK DONE ─────────────────────────────────────────────
function markDone(a) {
  const row  = a.closest('.user-row');
  const user = row.dataset.user;
  if (getLS('ig_favs').includes(user)) return;

  row.classList.add('done');
  a.innerHTML = SVG.check + '<span class="open-label">Hecho</span>';

  const visited = getLS('ig_visited');
  if (!visited.includes(user)) { visited.push(user); setLS('ig_visited', visited); }
  updateCounts();
}

// ── UNDO DONE ─────────────────────────────────────────────
function undoDone(btn) {
  const row  = btn.closest('.user-row');
  const user = row.dataset.user;

  row.classList.remove('done');
  row.querySelector('.open-btn').innerHTML = SVG.ext + '<span class="open-label">Perfil</span>';

  const visited = getLS('ig_visited');
  const idx = visited.indexOf(user);
  if (idx !== -1) { visited.splice(idx, 1); setLS('ig_visited', visited); }
  updateCounts();
}

// ── TABS ──────────────────────────────────────────────────
function switchTab(tab) {
  document.querySelectorAll('.tab-btn').forEach(b => {
    const isActive = b.id === (tab === 'unf' ? 'tabUnf' : 'tabFav');
    b.classList.toggle('active', isActive);
    b.setAttribute('aria-selected', isActive);
  });
  document.getElementById('contentUnf').classList.toggle('active', tab === 'unf');
  document.getElementById('contentFav').classList.toggle('active', tab === 'fav');
}

// ── SEARCH ────────────────────────────────────────────────
function filterUnf() {
  const q    = document.getElementById('searchUnf').value.toLowerCase();
  const favs = new Set(getLS('ig_favs'));
  let visible = 0;
  document.querySelectorAll('#listUnf .user-row').forEach(r => {
    if (favs.has(r.dataset.user)) { r.style.display = 'none'; return; }
    const show = r.dataset.user.includes(q);
    r.style.display = show ? '' : 'none';
    if (show) visible++;
  });
  document.getElementById('emptyUnf').style.display = visible === 0 ? '' : 'none';
}

function filterFav() {
  const q = document.getElementById('searchFav').value.toLowerCase();
  document.querySelectorAll('#listFav .user-row').forEach(r => {
    r.style.display = r.dataset.user.includes(q) ? '' : 'none';
  });
}

// ── COUNTS ────────────────────────────────────────────────
function updateCounts() {
  const favs    = getLS('ig_favs');
  const favSet  = new Set(favs);
  const allRows = [...document.querySelectorAll('#listUnf .user-row')].filter(r => !favSet.has(r.dataset.user));
  const done    = allRows.filter(r => r.classList.contains('done'));

  document.getElementById('visitedCount').textContent  = done.length;
  document.getElementById('totalNonFav').textContent   = allRows.length;
  document.getElementById('statRemaining').textContent = allRows.length - done.length;
  document.getElementById('badgeUnf').textContent      = allRows.length - done.length;
  document.getElementById('badgeFav').textContent      = favs.length;
}

// ── CLEAR FAVORITES ───────────────────────────────────────
function clearFavs() {
  const favs = getLS('ig_favs');
  if (favs.length === 0) {
    showToast('No hay favoritos guardados', 'err');
    return;
  }
  if (!confirm(`¿Eliminar los ${favs.length} favoritos guardados del navegador?`)) return;
  setLS('ig_favs', []);
  buildUnfList();
  showToast('Favoritos eliminados', 'ok');
}

// ── MODAL TUTORIAL ────────────────────────────────────────
function openTutorialModal() {
  const modal = document.getElementById('tutorialModal');
  if (modal) {
    modal.classList.add('active');
    document.body.style.overflow = 'hidden';
  }
}

function closeTutorialModal() {
  const modal = document.getElementById('tutorialModal');
  if (modal) {
    modal.classList.remove('active');
    document.body.style.overflow = '';
  }
}

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') closeTutorialModal();
});

// ── BACK TO TOP ───────────────────────────────────────────
function scrollToTop() {
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

window.addEventListener('scroll', () => {
  const btn = document.getElementById('backToTopBtn');
  if (!btn) return;
  if (window.scrollY > 300) {
    btn.classList.add('show');
  } else {
    btn.classList.remove('show');
  }
}, { passive: true });

// ── TOAST ─────────────────────────────────────────────────
let toastTimer = null;
function showToast(msg, type = '') {
  const t = document.getElementById('toast');
  const checkSVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`;
  const errSVG   = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`;
  t.innerHTML = (type === 'ok' ? checkSVG : errSVG) + `<span>${escHtml(msg)}</span>`;
  t.className = `toast ${type} show`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2800);
}

// ── HELPERS ───────────────────────────────────────────────
function escHtml(s) {
  // También comillas: el resultado se interpola en atributos (aria-label).
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
    .replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}
function getLS(key) {
  try { return JSON.parse(localStorage.getItem(key) || '[]'); } catch { return []; }
}
function setLS(key, val) {
  localStorage.setItem(key, JSON.stringify(val));
}

// ── INIT (restore saved session) ──────────────────────────
(function init() {
  const saved = localStorage.getItem('ig_data');
  if (!saved) return;
  try {
    const data = JSON.parse(saved);
    allNonFollowers = data.nonFollowers || [];
    if (allNonFollowers.length > 0) showResults(data.followingCount, data.followersCount);
  } catch { /* ignore */ }
})();

