/* === VIEW/CONTROLLER: Průběh utkání, skóre a události (js/match.js) === */

function renderStepper() {
  $('stepper').replaceChildren(...PHASES.map((name, i) => {
    const done = i < state.phase || state.phase === 4;
    const current = i === state.phase && state.phase < 4;
    return h('li', {
      class: done ? 'done' : current ? 'current' : '',
      'aria-current': current ? 'step' : null
    }, h('span', { class: 'dot', 'aria-hidden': 'true' }, done ? '✓' : String(i + 1)), name);
  }));
}

function playerRow(teamKey, num, mark) {
  const p = state.teams[teamKey].roster.find((x) => x.number === num);
  return h('p', { class: 'tl-row' },
    mark ? [h('span', { class: 'tl-arrow ' + mark.cls, 'aria-hidden': 'true' }, mark.sym), h('span', { class: 'sr-only' }, mark.label + ': ')] : null,
    h('span', { class: 'jersey' }, String(num)),
    h('span', { class: 'tl-name' }, p ? p.name : 'Neznámý hráč')
  );
}

function eventItem(e, ed) {
  const sub = e.type === 'sub';
  const isOwn = e.type === 'goal' && e.goalKind === 'own';
  const side = isOwn ? (e.team === 'home' ? 'away' : 'home') : e.team;
  const detail = e.goalKind === 'penalty' ? 'pokutový kop' : isOwn ? 'vlastní branka' : '';

  return h('li', { class: 'tl-item ' + side },
    h('span', { class: 'tl-min' }, e.minute + '\u2032'),
    h('div', { class: 'tl-ev' },
      h('p', { class: 'tl-team' }, state.teams[side].name),
      h('p', { class: 'tl-row' },
        sub ? null : h('span', { class: 'tl-ico ' + e.type + (isOwn ? ' own' : ''), 'aria-hidden': 'true' }),
        h('strong', {}, TYPE_LABEL[e.type]),
        detail ? h('span', { class: 'tl-note' + (isOwn ? ' own' : '') }, detail) : null
      ),
      sub
        ? [
            playerRow(e.team, e.playerNum, { sym: '\u2193', cls: 'out', label: 'Odchází' }),
            playerRow(e.team, e.playerInNum, { sym: '\u2191', cls: 'in', label: 'Nastupuje' })
          ]
        : playerRow(e.team, e.playerNum),
        e.type === 'red' && e.redReason
        ? h('div', { class: 'tl-actions' },
        h('button', { type: 'button', class: 'btn outline small', onclick: () => openEventDialog(e) }, 'Upravit'),
        h('button', { type: 'button', class: 'btn outline small', onclick: () => removeEvent(e) }, 'Odebrat')
      ) : null
    )
  );
}

function renderEvents() {
  const list = [...state.events].sort((a, b) => a.minute - b.minute || a.id - b.id);
  const ed = canEditEvents();
  const items = [];
  if (list.length) {
    const half = score(state.events, 45);
    let halfDone = !(state.phase >= 2 || list.some((e) => e.minute > 45));
    const halfLine = () => {
      items.push(h('li', { class: 'tl-half' }, h('span', {}, 'Poločas ' + half.home + ' : ' + half.away)));
      halfDone = true;
    };
    for (const e of list) {
      if (!halfDone && e.minute > 45) halfLine();
      items.push(eventItem(e, ed));
    }
    if (!halfDone) halfLine();
  } else {
    items.push(h('li', { class: 'empty' }, currentRole === 'club' ? 'Průběh utkání zadává rozhodčí.' : 'Zatím nejsou zapsány žádné události.'));
  }
  $('events').classList.toggle('is-empty', !list.length);
  $('events').replaceChildren(...items);
  $('add').disabled = !ed;
  $('add').hidden = currentRole === 'club';
}

function renderScore() {
  const s = score(state.events, 999);
  const p = score(state.events, 45);
  $('score-home').textContent = s.home;
  $('score-away').textContent = s.away;
  $('half').textContent = state.phase >= 2 ? 'Poločas ' + p.home + ' : ' + p.away : '';
  $('sb-phase').textContent = state.phase === 4 ? 'Zápis uzavřen' : PHASES[state.phase];
  $('sb-home').textContent = state.teams.home.name;
  $('sb-away').textContent = state.teams.away.name;
  $('scoreboard').setAttribute('aria-label', state.teams.home.name + ' ' + s.home + ' : ' + s.away + ' ' + state.teams.away.name);
}

function renderChecks() {
  $('checks').replaceChildren(...validate(state).map((c) =>
    h('li', {},
      h('span', {}, c.label, c.detail ? h('small', {}, c.detail) : null),
      h('span', { class: 'chip ' + (c.ok ? 'ok' : 'warn') }, c.ok ? 'Splněno' : 'Chybí')
    )
  ));
}

function fillFormsData() {
  if (!$('rewards-form')) return;
  $('rewards-form').elements.fee.value = state.rewards.fee;
  $('rewards-form').elements.travel.value = state.rewards.travel;
  $('report-form').elements.report.value = state.refereeReport;
  const disableForms = currentRole === 'club' || state.phase === 4;
  $('rewards-form').elements.fee.disabled = disableForms;
  $('rewards-form').elements.travel.disabled = disableForms;
  $('rewards-form').querySelector('button').disabled = disableForms;
  $('report-form').elements.report.disabled = disableForms;
  $('report-form').querySelector('button').disabled = disableForms;
}

function renderActions() {
  const next = $('next');
  const label = NEXT_LABEL[state.phase];
  next.hidden = label === null || currentRole === 'club';
  next.textContent = label || '';
  let blocked = false;
  if (state.phase === 0) {
    blocked = !(
      state.lineupsConfirmed.home &&
      state.lineupsConfirmed.away &&
      state.teams.home.staff.manager.trim() !== '' &&
      state.teams.away.staff.manager.trim() !== ''
    );
    next.title = blocked ? 'Před zahájením musí být potvrzeny obě sestavy a vyplněni vedoucí.' : '';
  } else if (state.phase === 3) {
    blocked = !validate(state).every((c) => c.ok);
    next.title = blocked ? 'Nejdřív splňte všechny body kontroly.' : '';
  } else {
    next.title = '';
  }
  next.disabled = blocked;

  const prev = $('prev');
  if (prev) prev.hidden = currentRole === 'club' || state.phase === 0 || state.phase === 4;
}

function render() {
  document.querySelectorAll('.only-club').forEach(el => el.hidden = (currentRole !== 'club'));
  document.querySelectorAll('.only-referee').forEach(el => el.hidden = (currentRole !== 'referee'));

  $('title').textContent = state.teams.home.name + ' – ' + state.teams.away.name;

  const dbMatch = getMatch(state.matchId);
  if ($('match-meta') && dbMatch) {
    $('match-meta').textContent = `${db.league.name}, ${dbMatch.round}. kolo | ${dbMatch.date}`;
  }

  const u = getCurrentUser();
  if ($('sidebar-user-name')) {
    $('sidebar-user-name').textContent = u ? u.name : (currentRole === 'referee' ? 'Rozhodčí' : 'Administrátor Klubu');
  }

  const canAnyLineup = canEditTeamLineup('home') || canEditTeamLineup('away');
  $('role-warning').replaceChildren(...(currentRole === 'club'
    ? [
        h('strong', {}, 'Zástupce klubu. '),
        state.phase === 0
          ? (canAnyLineup ? 'Můžete upravovat a potvrdit sestavu svého týmu.' : 'Prohlížíte utkání jiných klubů (jen pro čtení).')
          : h('span', { class: 'lock' }, 'Zápas byl zahájen, úpravy jsou uzamčeny.')
      ]
    : [h('strong', {}, 'Rozhodčí. '), 'Plná práva k zápisu.']));

  renderStepper();
  renderEvents();
  renderScore();
  renderLineups();
  renderChecks();
  renderActions();

  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));

  const el = $('saved');
  el.className = 'chip ok';
  el.textContent = 'Uloženo v ' + new Date().toLocaleTimeString('cs-CZ');
}

/* --- Potvrzovací dialog --- */
function confirmDialog(title, text, yes) {
  return new Promise((resolve) => {
    const d = $('confirm-dialog');
    $('cf-title').textContent = title;
    $('cf-text').textContent = text;
    $('cf-yes').textContent = yes;
    const done = (v) => { d.close(); resolve(v); };
    $('cf-yes').onclick = () => done(true);
    $('cf-no').onclick = () => done(false);
    d.addEventListener('cancel', () => resolve(false), { once: true });
    d.showModal();
  });
}

/* --- Dialog: Události v utkání --- */
const form = $('event-form');
const dlg = $('event-dialog');
let editingId = null;
const val = (name) => form.elements[name].value;
const num = (name) => Number(val(name)) || 0;

function fillGrid(container, name, teamKey, selectedNum, filterFn = null) {
  let roster = [...state.teams[teamKey].roster].sort((a, b) => a.number - b.number);
  if (filterFn) roster = roster.filter(filterFn);

  if (roster.length === 0) {
    container.replaceChildren(h('p', { class: 'muted', style: 'grid-column: 1/-1; font-size: 0.9rem;' }, 'Žádní dostupní hráči.'));
    return;
  }

  container.replaceChildren(...roster.map(p => {
    const surname = p.name.trim().split(/\s+/).slice(-1)[0];
    return h('label', { class: 'choice', title: p.name },
      h('input', { type: 'radio', name, value: String(p.number), checked: selectedNum === p.number }),
      h('span', { class: 'p-choice' },
        h('strong', { class: 'p-choice-num' }, String(p.number)),
        h('small', { class: 'p-choice-name' }, surname)
      )
    );
  }));
}

function refreshGrids(selPlayerNum, selInNum) {
  const type = val('type');
  const teamKey = val('team');

  $('in-box').hidden = type !== 'sub';
  $('kind-box').hidden = type !== 'goal';
  $('red-reason-box').hidden = type !== 'red';
  $('goal-count-box').style.display = (type === 'goal') ? 'flex' : 'none';
  $('player-legend').textContent = type === 'sub' ? 'Odchází (ze hřiště), číslo dresu' : 'Hráč, číslo dresu';

  const subbedOut = new Set();
  const subbedIn = new Set();
  const ejected = new Set();
  const yellows = {};

  for (const ev of state.events) {
    if (ev.team !== teamKey || ev.id === editingId) continue;
    if (ev.type === 'sub') {
      subbedOut.add(ev.playerNum);
      subbedIn.add(ev.playerInNum);
    } else if (ev.type === 'red') {
      ejected.add(ev.playerNum);
    } else if (ev.type === 'yellow') {
      yellows[ev.playerNum] = (yellows[ev.playerNum] || 0) + 1;
    }
  }

  const isOnPitch = (num) => {
    const p = state.teams[teamKey].roster.find(x => x.number === num);
    return p && (p.isStarter || subbedIn.has(num)) && !subbedOut.has(num) && !ejected.has(num);
  };

  let playerFilter = null;
  let inFilter = null;

  if (type === 'goal') {
    playerFilter = (p) => isOnPitch(p.number) || (editingId && p.number === selPlayerNum);
  } else if (type === 'yellow') {
    playerFilter = (p) => (!ejected.has(p.number) && (yellows[p.number] || 0) < 2) || (editingId && p.number === selPlayerNum);
  } else if (type === 'red') {
    playerFilter = (p) => !ejected.has(p.number) || (editingId && p.number === selPlayerNum);
  } else if (type === 'sub') {
    playerFilter = (p) => isOnPitch(p.number) || (editingId && p.number === selPlayerNum);
    inFilter = (p) => (!p.isStarter && !subbedIn.has(p.number) && !ejected.has(p.number)) || (editingId && p.number === selInNum);
  }

  fillGrid($('player-grid'), 'playerNum', teamKey, selPlayerNum || 0, playerFilter);
  fillGrid($('in-grid'), 'playerInNum', teamKey, selInNum || 0, inFilter);
}

function openEventDialog(e) {
  editingId = e ? e.id : null;
  $('dlg-title').textContent = e ? 'Upravit událost' : 'Nová událost';

  $('team-box').replaceChildren(...['home', 'away'].map((t, i) =>
    h('label', { class: 'choice' },
      h('input', { type: 'radio', name: 'team', value: t, checked: (!e && i === 0) || (e && e.team === t) }),
      h('span', {}, state.teams[t].name)
    )
  ));

  form.elements.type.value = e ? e.type : 'goal';
  form.elements.team.value = e ? e.team : 'home';
  form.elements.kind.value = e && e.goalKind ? e.goalKind : 'regular';
  form.elements.redReasonPreset.value = (e && e.redReasonPreset) ? e.redReasonPreset : '';
  form.elements.redReasonNote.value = (e && e.redReasonNote) ? e.redReasonNote : '';
  form.elements.minute.value = e ? e.minute : '';
  $('goal-count').value = 1;
  $('form-error').textContent = '';

  refreshGrids(e ? e.playerNum : 0, e ? e.playerInNum : 0);
  dlg.showModal();
}

form.addEventListener('change', (ev) => {
  if (ev.target.name === 'team') {
    refreshGrids(0, 0);
  } else if (ev.target.name === 'type') {
    refreshGrids(num('playerNum'), num('playerInNum'));
  }
});

form.addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const type = val('type');
  const team = val('team');
  const minute = Number(val('minute'));
  const playerNum = num('playerNum');
  const playerInNum = num('playerInNum');

  const presetEl = form.elements.redReasonPreset;
  const noteEl = form.elements.redReasonNote;
  const redPreset = type === 'red' && presetEl ? presetEl.value : '';
  const redNote = type === 'red' && noteEl ? noteEl.value.trim() : '';
  const redReason = type === 'red'
    ? (redPreset === 'Jiné' ? redNote : (redNote ? `${redPreset} – ${redNote}` : redPreset))
    : null;

  let err = !Number.isInteger(minute) || minute < 1 || minute > 120
    ? 'Zadejte minutu od 1 do 120.'
    : !playerNum
      ? 'Vyberte hráče.'
      : type === 'sub' && !playerInNum
        ? 'Vyberte hráče, který nastupuje.'
        : type === 'sub' && playerInNum === playerNum
          ? 'Střídaný a nastupující hráč musí být různí.'
          : type === 'red' && !redPreset
            ? 'Vyberte důvod udělení červené karty.'
            : type === 'red' && redPreset === 'Jiné' && !redNote
              ? 'U volby „Jiný důvod“ napište popis vyloučení.'
              : !editingId && state.phase === 2 && minute < 46
                ? 'Ve 2. poločase zadejte minutu od 46 výše (1. poločas upravte v seznamu).'
                : '';

  if (!err) {
    const testEvent = {
      id: editingId || state.nextId,
      minute,
      type,
      team,
      playerNum,
      playerInNum: type === 'sub' ? playerInNum : null,
      goalKind: type === 'goal' ? val('kind') : null,
      redReason,
      redReasonPreset: type === 'red' ? redPreset : null,
      redReasonNote: type === 'red' ? redNote : null
    };
    const simulated = editingId
      ? state.events.map(x => x.id === editingId ? testEvent : x)
      : [...state.events, testEvent];

    const logicErrs = checkEventsConsistency(simulated, state.teams);
    const blockingErr = logicErrs.find(msg => !msg.startsWith('Chybí červená karta po 2. ŽK'));
    if (blockingErr) err = blockingErr;
  }

  $('form-error').textContent = err;
  if (err) return;

  const goalAmount = type === 'goal' && !editingId ? (Number($('goal-count').value) || 1) : 1;
  for (let i = 0; i < goalAmount; i++) {
    const data = {
      minute,
      type,
      team,
      playerNum,
      playerInNum: type === 'sub' ? playerInNum : null,
      goalKind: type === 'goal' ? val('kind') : null,
      redReason,
      redReasonPreset: type === 'red' ? redPreset : null,
      redReasonNote: type === 'red' ? redNote : null
    };
    if (editingId) {
      const idx = state.events.findIndex((x) => x.id === editingId);
      state.events[idx] = Object.assign({}, state.events[idx], data);
    } else {
      state.events.push(Object.assign({ id: state.nextId++ }, data));
    }
  }

  dlg.close();

  if (type === 'yellow') {
    const yellows = state.events.filter(x => x.team === team && x.playerNum === playerNum && x.type === 'yellow').length;
    const hasRed = state.events.some(x => x.team === team && x.playerNum === playerNum && x.type === 'red');
    if (yellows >= 2 && !hasRed) {
      const addRed = await confirmDialog(
        'Druhá žlutá karta',
        `${getPlayerName(team, playerNum)} obdržel druhou žlutou kartu. Chcete mu automaticky zapsat červenou kartu v ${minute}. minutě?`,
        'Zapsat červenou'
      );
      if (addRed) {
        state.events.push({
          id: state.nextId++,
          minute,
          type: 'red',
          team,
          playerNum,
          playerInNum: null,
          goalKind: null,
          redReason: '2. žlutá karta',
          redReasonPreset: '2. žlutá karta',
          redReasonNote: ''
        });
      }
    }
  }

  render();
});

$('cancel').addEventListener('click', () => dlg.close());

async function removeEvent(e) {
  const ok = await confirmDialog(
    'Odebrat událost?',
    e.minute + '. min, ' + TYPE_LABEL[e.type] + ': ' + (e.type === 'sub' ? 'Střídání' : getPlayerName(e.team, e.playerNum)),
    'Odebrat'
  );
  if (!ok) return;
  state.events = state.events.filter((x) => x.id !== e.id);
  render();
}

/* --- Automatické ukládání odměn a zprávy rozhodčího --- */
if ($('rewards-form')) {
  const syncRewards = () => {
    state.rewards.fee = $('rewards-form').elements.fee.value;
    state.rewards.travel = $('rewards-form').elements.travel.value;
    render();
  };
  $('rewards-form').addEventListener('input', syncRewards);
  $('rewards-form').addEventListener('submit', (ev) => { ev.preventDefault(); syncRewards(); });

  const syncReport = () => {
    state.refereeReport = $('report-form').elements.report.value;
    render();
  };
  $('report-form').addEventListener('input', syncReport);
  $('report-form').addEventListener('submit', (ev) => { ev.preventDefault(); syncReport(); });
}

/* --- Inicializace tlačítek --- */
document.addEventListener('DOMContentLoaded', () => {
  $('add')?.addEventListener('click', () => openEventDialog(null));
  $('print')?.addEventListener('click', () => window.print());

  $('prev')?.addEventListener('click', async () => {
    if (state.phase <= 0 || state.phase >= 4) return;
    if (state.phase === 1) {
      const msg = state.events.length > 0
        ? 'V zápisu jsou již zadané události. Návratem před zápas se tyto události smažou a sestavy se znovu odemknou. Pokračovat?'
        : 'Sestavy se znovu odemknou pro úpravy.';
      const ok = await confirmDialog('Vrátit se před zápas?', msg, 'Vrátit zpět');
      if (!ok) return;
      state.events = [];
    }
    state.phase -= 1;
    render();
    fillFormsData();
  });

  $('next')?.addEventListener('click', async () => {
    if (state.phase === 0) {
      if (!state.lineupsConfirmed.home || !state.lineupsConfirmed.away || state.teams.home.staff.manager.trim() === '' || state.teams.away.staff.manager.trim() === '') return;
      const ok = await confirmDialog('Zahájit zápas?', 'Po zahájení zápasu se sestavy a realizační týmy trvale uzamknou pro oba týmy.', 'Zahájit zápas');
      if (!ok) return;
    }
    if (state.phase === 3) {
      if (!validate(state).every((c) => c.ok)) return;
      const ok = await confirmDialog('Uzavřít zápis?', 'Po uzavření už nepůjde zápis upravit.', 'Uzavřít zápis');
      if (!ok) return;
    }
    state.phase += 1;
    render();
    fillFormsData();
  });

  $('reset')?.addEventListener('click', async () => {
    if (await confirmDialog('Obnovit ukázková data?', 'Všechny změny se smažou.', 'Obnovit')) {
      state = seed();
      lineupErrors.home = '';
      lineupErrors.away = '';
      fillFormsData();
      render();
    }
  });

  fillFormsData();
  render();
});