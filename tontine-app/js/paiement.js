var currentUser = null;
var currentGroup = null;
var currentConfig = null;
var selectedMethod = 'orange';

async function init() {
  var sessionData = await db.auth.getSession();
  var session = sessionData.data.session;
  if (!session) { window.location.href = 'index.html'; return; }
  currentUser = session.user;

  var membreResult = await db.from('group_members').select('group_id').eq('user_id', currentUser.id).maybeSingle();
  if (!membreResult.data) { window.location.href = 'selection.html'; return; }

  var groupResult = await db.from('groups').select('id, status, current_session, config_id').eq('id', membreResult.data.group_id).single();
  currentGroup = groupResult.data;

  var configResult = await db.from('tontine_configs').select('*').eq('id', currentGroup.config_id).single();
  currentConfig = configResult.data;

  document.getElementById('paiement-montant').textContent = currentConfig.amount.toLocaleString() + ' FCFA';

  // Vérifier si déjà payé
  var contribResult = await db.from('contributions').select('status').eq('group_id', currentGroup.id).eq('user_id', currentUser.id).eq('session_number', currentGroup.current_session).maybeSingle();
  if (contribResult.data && contribResult.data.status === 'paid') {
    document.getElementById('btn-payer').textContent = 'Déjà payé cette séance';
    document.getElementById('btn-payer').disabled = true;
    document.getElementById('btn-payer').style.opacity = '0.5';
  }
}

function selectMethod(method) {
  selectedMethod = method;
  document.querySelectorAll('.method-card').forEach(function(c) { c.classList.remove('active'); });
  event.currentTarget.classList.add('active');
}

async function lancerPaiement() {
  var phone = document.getElementById('phone-number').value.trim();
  if (!phone || phone.length < 8) {
    showMessage('Entrez un numéro valide.', 'error');
    return;
  }

  var btn = document.getElementById('btn-payer');
  btn.disabled = true;
  btn.textContent = 'Traitement...';

  var stepsDiv = document.getElementById('paiement-steps');
  stepsDiv.style.display = 'block';

  // Simulation étape 1
  setStep(1, 'Connexion à la passerelle...');
  await attendre(1500);

  // Simulation étape 2
  setStep(2, 'Envoi de la demande au ' + phone + '...');
  await attendre(2000);

  // Simulation étape 3 — succès
  setStep(3, 'Paiement confirmé !');
  await attendre(500);

  // Enregistrer en base
  var existing = await db.from('contributions').select('id').eq('group_id', currentGroup.id).eq('user_id', currentUser.id).eq('session_number', currentGroup.current_session).maybeSingle();

  if (existing.data) {
    await db.from('contributions').update({ status: 'paid', paid_at: new Date().toISOString() }).eq('id', existing.data.id);
  } else {
    await db.from('contributions').insert({
      group_id: currentGroup.id,
      user_id: currentUser.id,
      session_number: currentGroup.current_session,
      amount: currentConfig.amount,
      status: 'paid',
      paid_at: new Date().toISOString()
    });
  }

  showMessage('Paiement de ' + currentConfig.amount.toLocaleString() + ' FCFA effectué avec succès !', 'success');
  btn.textContent = 'Payé !';

  setTimeout(function() { window.location.href = 'dashboard.html'; }, 2000);
}

function setStep(step, message) {
  document.getElementById('step-message').textContent = message;
  for (var i = 1; i <= 3; i++) {
    var el = document.getElementById('step' + i);
    if (i < step) { el.className = 'step done'; }
    else if (i === step) { el.className = 'step active'; }
    else { el.className = 'step'; }
  }
}

function attendre(ms) {
  return new Promise(function(resolve) { setTimeout(resolve, ms); });
}

function showMessage(msg, type) {
  var el = document.getElementById('paiement-message');
  el.textContent = msg;
  el.className = 'message ' + type;
}

init();