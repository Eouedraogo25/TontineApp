// js/selection.js

var currentUser = null;

async function init() {
  var sessionData = await db.auth.getSession();
  var session = sessionData.data.session;
  
  if (!session) {
    window.location.href = 'index.html';
    return;
  }
  
  currentUser = session.user;

  var membreData = await db
    .from('group_members')
    .select('group_id')
    .eq('user_id', currentUser.id)
    .maybeSingle();

  if (membreData.data) {
    window.location.href = 'dashboard.html';
    return;
  }

  chargerConfigs();
}

async function chargerConfigs() {
  var result = await db
    .from('tontine_configs')
    .select('*')
    .order('amount');

  if (result.error || !result.data) {
    document.getElementById('configs-list').innerHTML = '<p>Erreur de chargement.</p>';
    return;
  }

  var grid = document.getElementById('configs-list');
  grid.innerHTML = '';

  result.data.forEach(function(config) {
    var freq = config.frequency === 'weekly' ? 'Hebdomadaire' : 'Mensuelle';
    var card = document.createElement('div');
    card.className = 'config-card';
    card.innerHTML =
      '<div class="config-amount">' + config.amount.toLocaleString() + ' FCFA</div>' +
      '<div class="config-details">' +
        '<span>📅 ' + freq + '</span>' +
        '<span>🔄 ' + config.cycle_duration + ' séances</span>' +
        '<span>👥 Max ' + config.max_members + ' membres</span>' +
      '</div>' +
      '<button class="btn-primary" onclick="rejoindre(\'' + config.id + '\', ' + config.max_members + ')">Rejoindre</button>';
    grid.appendChild(card);
  });
}

async function rejoindre(configId, maxMembers) {
  showMessage('Recherche d\'un groupe disponible...', 'info');

  var gResult = await db
    .from('groups')
    .select('id')
    .eq('config_id', configId)
    .eq('status', 'filling');

  if (gResult.error) {
    showMessage('Erreur : ' + gResult.error.message, 'error');
    return;
  }

  var groupeId = null;
  var groupes = gResult.data;

  if (groupes && groupes.length > 0) {
    for (var i = 0; i < groupes.length; i++) {
      var mResult = await db
        .from('group_members')
        .select('id')
        .eq('group_id', groupes[i].id);

      if (mResult.data && mResult.data.length < maxMembers) {
        groupeId = groupes[i].id;
        break;
      }
    }
  }

  if (!groupeId) {
    var ngResult = await db
      .from('groups')
      .insert({ config_id: configId, status: 'filling' })
      .select()
      .single();

    if (ngResult.error) {
      showMessage('Erreur création groupe : ' + ngResult.error.message, 'error');
      return;
    }
    groupeId = ngResult.data.id;
  }

  var insertResult = await db
    .from('group_members')
    .insert({ group_id: groupeId, user_id: currentUser.id });

  if (insertResult.error) {
    showMessage('Erreur : ' + insertResult.error.message, 'error');
    return;
  }

  var allMembres = await db
    .from('group_members')
    .select('id, user_id')
    .eq('group_id', groupeId);

  var membres = allMembres.data;

  if (membres && membres.length >= maxMembers) {
    membres.sort(function() { return Math.random() - 0.5; });
    for (var j = 0; j < membres.length; j++) {
      await db
        .from('group_members')
        .update({ position: j + 1 })
        .eq('id', membres[j].id);
    }
    await db
      .from('groups')
      .update({ status: 'active', current_session: 1 })
      .eq('id', groupeId);
  }

  showMessage('Vous avez rejoint un groupe ! Redirection...', 'success');
  setTimeout(function() { window.location.href = 'dashboard.html'; }, 1500);
}

function showMessage(msg, type) {
  var el = document.getElementById('selection-message');
  el.textContent = msg;
  el.className = 'message ' + type;
}

init();