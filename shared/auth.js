// ============================================================
// MODULO DE AUTENTICACION COMPARTIDO (modo no-bloqueante)
// - El contenido de la pagina (mapa / panel) carga para CUALQUIERA,
//   sin pedir login, porque la lectura en la base de datos es publica.
// - El login solo aparece cuando se necesita hacer una ESCRITURA
//   (marcar una cuadra como hecha) y todavia no hay sesion.
// - Tambien maneja la pantalla de "crea tu contrasena" para quien
//   llega por un link de invitacion.
// Requiere que shared/supabase-config.js ya se haya cargado antes.
// ============================================================

let _currentUser = null;
let _pendingAfterLogin = null; // funcion a ejecutar automaticamente tras iniciar sesion

function isInviteOrRecoveryLink() {
  return /type=invite|type=recovery/.test(window.location.hash);
}

function cleanUrlHash() {
  history.replaceState(null, '', window.location.pathname + window.location.search);
}

function injectAuthUI() {
  const overlay = document.createElement('div');
  overlay.id = 'authOverlay';
  overlay.className = 'auth-overlay';
  overlay.innerHTML = `
    <form class="auth-box" id="loginForm">
      <h2>Iniciar sesi&oacute;n</h2>
      <p class="auth-sub" id="loginContextMsg">Ingresa con la cuenta que te invitaron.</p>
      <label class="auth-label">Correo</label>
      <input type="email" id="authEmail" class="auth-input" required autocomplete="username" />
      <label class="auth-label">Contrase&ntilde;a</label>
      <input type="password" id="authPassword" class="auth-input" required autocomplete="current-password" />
      <div class="auth-error" id="authError"></div>
      <div class="auth-actions-row">
        <button type="button" class="btn btn-secondary" id="btnCancelLogin">Cancelar</button>
        <button type="submit" class="btn btn-primary auth-submit" id="authSubmitBtn">Entrar</button>
      </div>
    </form>

    <form class="auth-box" id="setPasswordForm" style="display:none;">
      <h2>Bienvenido</h2>
      <p class="auth-sub">Es tu primera vez aqu&iacute;. Crea una contrase&ntilde;a para tu cuenta.</p>
      <label class="auth-label">Nueva contrase&ntilde;a</label>
      <input type="password" id="newPassword" class="auth-input" required autocomplete="new-password" minlength="6" />
      <label class="auth-label">Repite la contrase&ntilde;a</label>
      <input type="password" id="newPassword2" class="auth-input" required autocomplete="new-password" minlength="6" />
      <div class="auth-error" id="setPasswordError"></div>
      <button type="submit" class="btn btn-primary auth-submit" id="setPasswordBtn">Guardar y entrar</button>
    </form>
  `;
  document.body.appendChild(overlay);

  const badge = document.createElement('div');
  badge.id = 'userBadge';
  badge.className = 'user-badge';
  badge.innerHTML = `
    <span id="userEmail"></span>
    <button id="loginBtn" class="logout-btn" style="display:none;">Iniciar sesi&oacute;n</button>
    <button id="logoutBtn" class="logout-btn" style="display:none;">Salir</button>
  `;
  document.body.appendChild(badge);

  positionUserBadge();
  window.addEventListener('resize', positionUserBadge);

  document.getElementById('loginBtn').addEventListener('click', () => openLoginOverlay());
  document.getElementById('btnCancelLogin').addEventListener('click', () => closeLoginOverlay());
  document.getElementById('logoutBtn').addEventListener('click', async () => {
    await supabaseClient.auth.signOut();
  });

  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) closeLoginOverlay();
  });

  document.getElementById('loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('authEmail').value.trim();
    const password = document.getElementById('authPassword').value;
    const errorBox = document.getElementById('authError');
    const submitBtn = document.getElementById('authSubmitBtn');
    errorBox.textContent = '';
    submitBtn.disabled = true;
    submitBtn.textContent = 'Entrando...';

    const { error } = await supabaseClient.auth.signInWithPassword({ email, password });

    submitBtn.disabled = false;
    submitBtn.textContent = 'Entrar';

    if (error) {
      errorBox.textContent = 'No se pudo iniciar sesion: ' + error.message;
    }
    // si tiene exito, onAuthStateChange se encarga del resto
  });

  document.getElementById('setPasswordForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const p1 = document.getElementById('newPassword').value;
    const p2 = document.getElementById('newPassword2').value;
    const errorBox = document.getElementById('setPasswordError');
    const submitBtn = document.getElementById('setPasswordBtn');
    errorBox.textContent = '';

    if (p1 !== p2) {
      errorBox.textContent = 'Las contrasenas no coinciden.';
      return;
    }
    if (p1.length < 6) {
      errorBox.textContent = 'La contrasena debe tener al menos 6 caracteres.';
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'Guardando...';

    const { error } = await supabaseClient.auth.updateUser({ password: p1 });

    submitBtn.disabled = false;
    submitBtn.textContent = 'Guardar y entrar';

    if (error) {
      errorBox.textContent = 'No se pudo guardar la contrasena: ' + error.message;
      return;
    }

    cleanUrlHash();
  });
}

function positionUserBadge() {
  const badge = document.getElementById('userBadge');
  const header = document.querySelector('header');
  if (!badge || !header) return;
  const headerRect = header.getBoundingClientRect();
  badge.style.top = (headerRect.bottom + 10) + 'px';
}

function openLoginOverlay(contextMessage) {
  const overlay = document.getElementById('authOverlay');
  const loginForm = document.getElementById('loginForm');
  const setPasswordForm = document.getElementById('setPasswordForm');
  const contextMsg = document.getElementById('loginContextMsg');
  if (contextMessage) contextMsg.textContent = contextMessage;
  loginForm.style.display = 'flex';
  setPasswordForm.style.display = 'none';
  overlay.classList.add('open');
}

function closeLoginOverlay() {
  document.getElementById('authOverlay').classList.remove('open');
  _pendingAfterLogin = null;
}

function showSetPasswordForm() {
  const overlay = document.getElementById('authOverlay');
  document.getElementById('loginForm').style.display = 'none';
  document.getElementById('setPasswordForm').style.display = 'flex';
  overlay.classList.add('open');
}

function updateBadge(user) {
  const emailSpan = document.getElementById('userEmail');
  const loginBtn = document.getElementById('loginBtn');
  const logoutBtn = document.getElementById('logoutBtn');
  if (user) {
    emailSpan.textContent = user.email;
    emailSpan.style.display = 'inline';
    loginBtn.style.display = 'none';
    logoutBtn.style.display = 'inline-block';
  } else {
    emailSpan.textContent = '';
    emailSpan.style.display = 'none';
    loginBtn.style.display = 'inline-block';
    logoutBtn.style.display = 'none';
  }
}

/**
 * Inicializa el sistema de auth SIN bloquear la pagina.
 * onChange(user|null) se llama cada vez que cambia el estado de sesion
 * (al cargar, al iniciar sesion, al cerrar sesion).
 */
function initAuth(onChange) {
  injectAuthUI();

  function handleSession(session) {
    if (session && session.user) {
      if (isInviteOrRecoveryLink()) {
        showSetPasswordForm();
        return;
      }
      _currentUser = session.user;
      updateBadge(_currentUser);
      closeLoginOverlay();

      if (_pendingAfterLogin) {
        const fn = _pendingAfterLogin;
        _pendingAfterLogin = null;
        fn();
      }
    } else {
      _currentUser = null;
      updateBadge(null);
    }
    onChange(_currentUser);
  }

  supabaseClient.auth.onAuthStateChange((event, session) => {
    handleSession(session);
  });

  supabaseClient.auth.getSession().then(({ data: { session } }) => {
    handleSession(session);
  });
}

function getCurrentUser() {
  return _currentUser;
}

/**
 * Ejecuta callback() si ya hay sesion. Si no, abre el login y guarda
 * el callback para correrlo automaticamente en cuanto inicie sesion.
 */
function requireLoginThen(callback, contextMessage) {
  if (_currentUser) {
    callback();
    return;
  }
  _pendingAfterLogin = callback;
  openLoginOverlay(contextMessage || 'Necesitas iniciar sesion para marcar una cuadra.');
}
