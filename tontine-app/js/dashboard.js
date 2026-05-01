var currentUser = null;
var currentGroup = null;
var currentConfig = null;
var currentMembre = null;

async function init() {
  var sessionData = await db.auth.getSession();
  var session = sessionData.data.session;
  if (!session) { window.location.href = 'index.html'; return; }
  currentUser = session.user;

  var profileResult = await db.from('profiles').select('username, role').eq('id', currentUser.id).single();
  if (profileResult.data) {
    document.getElementById('nav-username').textContent = profileResult.data.username;
    if (profileResult.data.role === 'admin') { window.location.href = 'admin.html'; return; }
  }

  var membreResult = await db.from('group_members').select('id, group_id, position').eq('user_id', currentUser.id).maybeSingle();
  if (!membreResult.data) { window.location.href = 'selection.html'; return; }
  currentMembre = membreResult.data;

  var groupResult = await db.from('groups').select('id, status, current_session, config_id').eq('id', currentMembre.group_id).single();
  currentGroup = groupResult.data;

  var configResult = await db.from('tontine_configs').select('*').eq('id', currentGroup.config_id).single();
  currentConfig = configResult.data;

  afficherInfosGroupe();
  afficherMaPosition();
  afficherBeneficiaire();
  afficherMonPaiement();
  afficherMembres();
  afficherHistorique();
  genererLienInvitation();
}

function afficherInfosGroupe() {
  document.getElementById('stat-montant').textContent = currentConfig.amount.toLocaleString() + ' FCFA';
  document.getElementById('stat-freq').textContent = currentConfig.frequency === 'weekly' ? 'Hebdo' : 'Mensuelle';
  document.getElementById('stat-session').textContent = currentGroup.current_session + ' / ' + currentConfig.cycle_duration;
  var badge = document.getElementById('group-status-badge');
  if (currentGroup.status === 'filling') {
    badge.textContent = 'En attente de membres';
    badge.className = 'status-badge filling';
  } else if (currentGroup.status === 'active') {
    badge.textContent = 'Groupe actif';
    badge.className = 'status-badge active';
  } else {
    badge.textContent = 'Cycle termine';
    badge.className = 'status-badge completed';
  }
}

function afficherMaPosition() {
  var pos = currentMembre.position;
  var posDiv = document.getElementById('ma-position');
  var infoP = document.getElementById('position-info');
  if (!pos) {
    posDiv.textContent = '...';
    infoP.textContent = 'Position assignee quand le groupe sera complet.';
    return;
  }
  posDiv.textContent = '#' + pos;
  if (pos === currentGroup.current_session) {
    infoP.textContent = 'C est votre tour cette seance !';
    infoP.style.color = '#2ed573';
  } else if (pos < currentGroup.current_session) {
    infoP.textContent = 'Vous avez deja recu votre part.';
    infoP.style.color = 'rgba(255,255,255,0.5)';
  } else {
    infoP.textContent = 'Vous recevrez a la seance ' + pos + '.';
    infoP.style.color = 'rgba(255,255,255,0.7)';
  }
}

async function afficherBeneficiaire() {
  var benDiv = document.getElementById('beneficiaire');
  if (currentGroup.status === 'filling') { benDiv.textContent = 'En attente...'; return; }
  var result = await db.from('group_members').select('position, user_id, profiles(username)').eq('group_id', currentGroup.id).eq('position', currentGroup.current_session).single();
  if (result.data) {
    benDiv.textContent = result.data.profiles.username;
    if (result.data.user_id === currentUser.id) { benDiv.style.color = '#2ed573'; benDiv.textContent += ' (Vous !)'; }
  }
}

async function afficherMonPaiement() {
  var statusDiv = document.getElementById('mon-paiement-status');
  var btnPayer = document.getElementById('btn-payer');
  if (currentGroup.status === 'filling') {
    statusDiv.textContent = 'En attente du demarrage du groupe.';
    statusDiv.className = 'paiement-status pending';
    return;
  }
  var result = await db.from('contributions').select('status, paid_at').eq('group_id', currentGroup.id).eq('user_id', currentUser.id).eq('session_number', currentGroup.current_session).maybeSingle();
  if (!result.data || result.data.status === 'pending') {
    statusDiv.textContent = 'Non paye pour cette seance';
    statusDiv.className = 'paiement-status pending';
    btnPayer.style.display = 'block';
  } else {
    statusDiv.textContent = 'Paye le ' + new Date(result.data.paid_at).toLocaleDateString('fr-FR');
    statusDiv.className = 'paiement-status paid';
    btnPayer.style.display = 'none';
  }
}

async function afficherMembres() {
  var result = await db.from('group_members').select('position, user_id, profiles(username)').eq('group_id', currentGroup.id).order('position');
  document.getElementById('stat-membres').textContent = result.data ? result.data.length : 0;
  var tbody = document.getElementById('membres-tbody');
  tbody.innerHTML = '';
  if (!result.data || result.data.length === 0) { tbody.innerHTML = '<tr><td colspan="4">Aucun membre.</td></tr>'; return; }
  for (var i = 0; i < result.data.length; i++) {
    var m = result.data[i];
    var username = m.profiles ? m.profiles.username : 'Inconnu';
    var position = m.position || '-';
    var isMe = m.user_id === currentUser.id;
    var isBenef = m.position === currentGroup.current_session;
    var contribResult = await db.from('contributions').select('status').eq('group_id', currentGroup.id).eq('user_id', m.user_id).eq('session_number', currentGroup.current_session).maybeSingle();
    var paiementStatus = contribResult.data && contribResult.data.status === 'paid' ? '<span class="badge-paid">Paye</span>' : '<span class="badge-pending">En attente</span>';
    var payoutResult = await db.from('payouts').select('id').eq('group_id', currentGroup.id).eq('user_id', m.user_id).maybeSingle();
    var aRecu = payoutResult.data ? '<span class="badge-paid">Oui</span>' : '<span class="badge-pending">Non</span>';
    var tr = document.createElement('tr');
    if (isMe) tr.className = 'row-me';
    if (isBenef) tr.className += ' row-benef';
    tr.innerHTML = '<td>' + (isBenef ? '🏆 ' : '') + position + '</td>' + '<td>' + username + (isMe ? ' (Moi)' : '') + '</td>' + '<td>' + (currentGroup.status === 'filling' ? '-' : paiementStatus) + '</td>' + '<td>' + (currentGroup.status === 'filling' ? '-' : aRecu) + '</td>';
    tbody.appendChild(tr);
  }
}

async function afficherHistorique() {
  var result = await db.from('payouts').select('session_number, amount, payout_at, profiles(username)').eq('group_id', currentGroup.id).order('session_number');
  var historiqueDiv = document.getElementById('historique-list');
  if (!result.data || result.data.length === 0) { historiqueDiv.innerHTML = '<p class="empty-text">Aucun versement effectue pour linstant.</p>'; return; }
  historiqueDiv.innerHTML = '';
  result.data.forEach(function(p) {
    var item = document.createElement('div');
    item.className = 'historique-item';
    item.innerHTML = '<span class="hist-session">Seance ' + p.session_number + '</span>' + '<span class="hist-user">' + p.profiles.username + '</span>' + '<span class="hist-amount">' + p.amount.toLocaleString() + ' FCFA</span>' + '<span class="hist-date">' + new Date(p.payout_at).toLocaleDateString('fr-FR') + '</span>';
    historiqueDiv.appendChild(item);
  });
}

async function deconnexion() {
  await db.auth.signOut();
  window.location.href = 'index.html';
}

function genererLienInvitation() {
  if (!currentMembre || !currentMembre.group_id) return;
  var baseUrl = window.location.origin + '/index.html';
  var lien = baseUrl + '?invite=' + currentMembre.group_id;
  document.getElementById('invite-link').value = lien;
}

function copierLien() {
  var input = document.getElementById('invite-link');
  input.select();
  document.execCommand('copy');
  var msg = document.getElementById('copy-message');
  msg.style.display = 'block';
  setTimeout(function() { msg.style.display = 'none'; }, 2000);
}

init();