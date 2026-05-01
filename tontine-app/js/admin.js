var currentUser = null;

async function init() {
  var sessionData = await db.auth.getSession();
  var session = sessionData.data.session;
  if (!session) { window.location.href = 'index.html'; return; }
  currentUser = session.user;

  var profileResult = await db.from('profiles').select('username, role').eq('id', currentUser.id).single();
  if (!profileResult.data || profileResult.data.role !== 'admin') {
    window.location.href = 'dashboard.html';
    return;
  }
  document.getElementById('nav-username').textContent = profileResult.data.username;

  chargerStats();
  chargerGroupes();
  chargerUtilisateurs();
  chargerContributions();
}

async function chargerStats() {
  var usersResult = await db.from('profiles').select('id', { count: 'exact' }).eq('role', 'user');
  document.getElementById('total-users').textContent = usersResult.count || 0;

  var groupsResult = await db.from('groups').select('id', { count: 'exact' });
  document.getElementById('total-groups').textContent = groupsResult.count || 0;

  var activeResult = await db.from('groups').select('id', { count: 'exact' }).eq('status', 'active');
  document.getElementById('total-active').textContent = activeResult.count || 0;

  var contribResult = await db.from('contributions').select('id', { count: 'exact' }).eq('status', 'paid');
  document.getElementById('total-contributions').textContent = contribResult.count || 0;
}

async function chargerGroupes() {
  var result = await db
    .from('groups')
    .select('id, status, current_session, config_id, tontine_configs(amount, frequency, cycle_duration), group_members(count)')
    .order('created_at', { ascending: false });

  var tbody = document.getElementById('groups-tbody');
  tbody.innerHTML = '';

  if (!result.data || result.data.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6">Aucun groupe.</td></tr>';
    return;
  }

  result.data.forEach(function(g) {
    var config = g.tontine_configs;
    var membres = g.group_members ? g.group_members[0].count : 0;
    var freq = config.frequency === 'weekly' ? 'Hebdo' : 'Mensuelle';
    var statusLabel = g.status === 'filling' ? 'En attente' : g.status === 'active' ? 'Actif' : 'Termine';
    var statusClass = g.status === 'filling' ? 'filling' : g.status === 'active' ? 'active' : 'completed';
    var tr = document.createElement('tr');
    tr.innerHTML =
      '<td>' + g.id.substr(0, 8) + '...</td>' +
      '<td>' + config.amount.toLocaleString() + ' FCFA</td>' +
      '<td>' + freq + '</td>' +
      '<td>' + membres + ' / ' + config.cycle_duration + '</td>' +
      '<td>' + g.current_session + ' / ' + config.cycle_duration + '</td>' +
      '<td><span class="status-badge ' + statusClass + '">' + statusLabel + '</span></td>';
    tbody.appendChild(tr);
  });
}

async function chargerUtilisateurs() {
  var result = await db
    .from('profiles')
    .select('id, username, role, created_at, group_members(group_id)')
    .order('created_at', { ascending: false });

  var tbody = document.getElementById('users-tbody');
  tbody.innerHTML = '';

  if (!result.data || result.data.length === 0) {
    tbody.innerHTML = '<tr><td colspan="4">Aucun utilisateur.</td></tr>';
    return;
  }

  result.data.forEach(function(u) {
    var groupe = u.group_members && u.group_members.length > 0 ? u.group_members[0].group_id.substr(0, 8) + '...' : 'Sans groupe';
    var date = new Date(u.created_at).toLocaleDateString('fr-FR');
    var tr = document.createElement('tr');
    tr.innerHTML =
      '<td>' + u.username + '</td>' +
      '<td><span class="status-badge ' + (u.role === 'admin' ? 'active' : 'filling') + '">' + u.role + '</span></td>' +
      '<td>' + groupe + '</td>' +
      '<td>' + date + '</td>';
    tbody.appendChild(tr);
  });
}

async function chargerContributions() {
  var result = await db
    .from('contributions')
    .select('amount, session_number, status, paid_at, profiles(username)')
    .order('created_at', { ascending: false })
    .limit(50);

  var tbody = document.getElementById('contributions-tbody');
  tbody.innerHTML = '';

  if (!result.data || result.data.length === 0) {
    tbody.innerHTML = '<tr><td colspan="5">Aucune contribution.</td></tr>';
    return;
  }

  result.data.forEach(function(c) {
    var date = c.paid_at ? new Date(c.paid_at).toLocaleDateString('fr-FR') : '-';
    var statusLabel = c.status === 'paid' ? '<span class="badge-paid">Paye</span>' : '<span class="badge-pending">En attente</span>';
    var tr = document.createElement('tr');
    tr.innerHTML =
      '<td>' + (c.profiles ? c.profiles.username : '-') + '</td>' +
      '<td>' + c.amount.toLocaleString() + ' FCFA</td>' +
      '<td>Seance ' + c.session_number + '</td>' +
      '<td>' + statusLabel + '</td>' +
      '<td>' + date + '</td>';
    tbody.appendChild(tr);
  });
}

async function deconnexion() {
  await db.auth.signOut();
  window.location.href = 'index.html';
}

var style = document.createElement('style');
style.textContent =
  '.admin-stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 20px; margin-bottom: 25px; }' +
  '.admin-stat-card { background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); border-radius: 16px; padding: 25px; text-align: center; }' +
  '.admin-stat-value { font-size: 2.5rem; font-weight: 700; color: #e94560; margin-bottom: 8px; }' +
  '.admin-stat-label { color: rgba(255,255,255,0.5); font-size: 0.85rem; text-transform: uppercase; }';
document.head.appendChild(style);

init();