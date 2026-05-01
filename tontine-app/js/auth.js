// js/auth.js

// Vérifier si déjà connecté
async function checkSession() {
  const { data: { session } } = await db.auth.getSession();
  if (session) {
    await redirectUser(session.user.id);
  }
}
checkSession();

// Basculer entre les onglets
function showTab(tab) {
  document.getElementById('login-form').style.display = tab === 'login' ? 'block' : 'none';
  document.getElementById('register-form').style.display = tab === 'register' ? 'block' : 'none';
  document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  event.target.classList.add('active');
}

// Inscription
async function register() {
  const username = document.getElementById('reg-username').value.trim();
  const email = document.getElementById('reg-email').value.trim();
  const password = document.getElementById('reg-password').value;

  if (!username || !email || !password) {
    showMessage('Remplis tous les champs.', 'error');
    return;
  }
  if (password.length < 6) {
    showMessage('Le mot de passe doit faire au moins 6 caractères.', 'error');
    return;
  }

  showMessage('Création du compte...', 'info');

  const { data, error } = await db.auth.signUp({
    email,
    password,
    options: { data: { username, role: 'user' } }
  });

  if (error) {
    showMessage('Erreur : ' + error.message, 'error');
    return;
  }

  showMessage('Compte créé ! Connexion en cours...', 'success');
  setTimeout(() => redirectUser(data.user.id), 1500);
}

// Connexion
async function login() {
  const email = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value;

  if (!email || !password) {
    showMessage('Remplis tous les champs.', 'error');
    return;
  }

  showMessage('Connexion en cours...', 'info');

  const { data, error } = await db.auth.signInWithPassword({ email, password });

  if (error) {
    showMessage('Erreur : ' + error.message, 'error');
    return;
  }

  await redirectUser(data.user.id);
}

/// Redirection selon le rôle
async function redirectUser(userId) {
  try {
    const { data: profile, error } = await db
      .from('profiles')
      .select('role')
      .eq('id', userId)
      .single();

    if (error || !profile) {
      showMessage('Erreur lors de la récupération du profil.', 'error');
      return;
    }

    if (profile.role === 'admin') {
      window.location.href = 'admin.html';
      return;
    }

    // Vérifier si l'utilisateur a déjà un groupe
    const { data: membre } = await db
      .from('group_members')
      .select('group_id')
      .eq('user_id', userId)
      .single();

    if (membre) {
      window.location.href = 'dashboard.html';
    } else {
      window.location.href = 'selection.html';
    }

  } catch (err) {
    showMessage('Erreur inattendue : ' + err.message, 'error');
  }
}

// Afficher un message
function showMessage(msg, type) {
  const el = document.getElementById('auth-message');
  el.textContent = msg;
  el.className = 'message ' + type;
}