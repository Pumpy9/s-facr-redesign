/* === VIEW/CONTROLLER: Sestavy, realizační tým a správa soupisky (js/lineups.js) === */

document.addEventListener('dragover', (e) => {
  e.preventDefault();
  if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
});

let draggedItem = null;
const lineupErrors = { home: '', away: '' };

function toggleStarterStatus(teamKey, playerId, toStarter) {
  const team = state.teams[teamKey];
  const player = team.roster.find(x => x.id === playerId);
  if (!player) return;

  if (toStarter) {
    if (team.roster.filter(p => p.isStarter).length >= 11) {
      lineupErrors[teamKey] = 'V základní sestavě už je 11 hráčů. Nejprve někoho pošlete na lavičku (↓).';
      render();
      return;
    }
  } else {
    player.isGK = false;
    player.isCapt = false;
  }

  player.isStarter = toStarter;
  lineupErrors[teamKey] = '';
  state.lineupsConfirmed[teamKey] = false;
  render();
}

function handleStaffInput(teamKey, field, inputEl) {
  state.teams[teamKey].staff[field] = inputEl.value;
  lineupErrors[teamKey] = '';
  state.lineupsConfirmed[teamKey] = false;

  const col = inputEl.closest('.lineup-col');
  if (col) {
    const cb = col.querySelector('.lineup-confirm input[type="checkbox"]');
    if (cb) cb.checked = false;
    const errEl = col.querySelector('.lineup-error');
    if (errEl) errEl.remove();
  }

  renderChecks();
  renderActions();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));

  const el = $('saved');
  if (el) {
    el.className = 'chip ok';
    el.textContent = 'Uloženo v ' + new Date().toLocaleTimeString('cs-CZ');
  }
}

function renderLineups() {
  $('lineups').replaceChildren(...['home', 'away'].map(teamKey => {
    const team = state.teams[teamKey];
    const sortedRoster = [...team.roster].sort((a, b) => a.number - b.number);
    const starters = sortedRoster.filter(p => p.isStarter);
    const subs = sortedRoster.filter(p => !p.isStarter);
    const ed = canEditTeamLineup(teamKey);

    const renderPlayer = (p) => {
      const roleStr = p.isGK && p.isCapt ? ' (B, K)' : p.isGK ? ' (B)' : p.isCapt ? ' (K)' : '';
      return h('li', {
        class: 'player-row',
        'data-id': String(p.id),
        style: ed ? 'cursor: grab; user-select: none;' : '',
        draggable: ed ? 'true' : null,
        ondragstart: ed ? (e) => {
          draggedItem = { id: p.id, teamKey };
          if (e.dataTransfer) {
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData('text/plain', String(p.id));
          }
          setTimeout(() => e.target.style.opacity = '0.3', 0);
        } : null,
        ondragend: ed ? (e) => { e.target.style.opacity = '1'; draggedItem = null; } : null,
        ondragenter: ed ? (e) => e.preventDefault() : null,
        ondragover: ed ? (e) => { e.preventDefault(); if (e.dataTransfer) e.dataTransfer.dropEffect = 'move'; } : null
      },
        h('span', { class: 'p-num' }, p.number),
        h('span', { class: 'p-name' }, p.name, !ed && roleStr ? h('strong', { style: 'color: var(--primary);' }, roleStr) : null),
        ed ? h('div', { class: 'p-actions' },
          p.isStarter ? h('button', {
            type: 'button',
            class: 'mini-tag' + (p.isGK ? ' active' : ''),
            title: 'Označit jako brankáře',
            onclick: () => {
              const nextVal = !p.isGK;
              if (nextVal) team.roster.forEach(x => { if (x.isStarter) x.isGK = false; });
              p.isGK = nextVal;
              lineupErrors[teamKey] = '';
              state.lineupsConfirmed[teamKey] = false;
              render();
            }
          }, 'B') : null,
          p.isStarter ? h('button', {
            type: 'button',
            class: 'mini-tag' + (p.isCapt ? ' active' : ''),
            title: 'Označit jako kapitána',
            onclick: () => {
              const nextVal = !p.isCapt;
              if (nextVal) team.roster.forEach(x => { if (x.isStarter) x.isCapt = false; });
              p.isCapt = nextVal;
              lineupErrors[teamKey] = '';
              state.lineupsConfirmed[teamKey] = false;
              render();
            }
          }, 'K') : null,
          h('button', {
            type: 'button',
            class: 'mini-tag move',
            title: p.isStarter ? 'Přesunout na lavičku' : 'Zařadit do základní sestavy',
            onclick: () => toggleStarterStatus(teamKey, p.id, !p.isStarter)
          }, p.isStarter ? '↓' : '↑')
        ) : null
      );
    };

    const createDropZone = (players, isStarterList) => {
      return h('ul', {
        class: 'lineup-list',
        style: ed ? 'min-height: 48px; padding: 4px; border: 2px dashed transparent; border-radius: 8px; transition: all 0.2s;' : '',
        ondragenter: ed ? (e) => { e.preventDefault(); if (e.dataTransfer) e.dataTransfer.dropEffect = 'move'; } : null,
        ondragover: ed ? (e) => {
          e.preventDefault();
          if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
          e.currentTarget.style.borderColor = 'var(--primary)';
          e.currentTarget.style.background = 'rgba(74, 99, 214, 0.05)';
        } : null,
        ondragleave: ed ? (e) => {
          e.currentTarget.style.borderColor = 'transparent';
          e.currentTarget.style.background = 'transparent';
        } : null,
        ondrop: ed ? (e) => {
          e.preventDefault();
          e.currentTarget.style.borderColor = 'transparent';
          e.currentTarget.style.background = 'transparent';

          if (!draggedItem || draggedItem.teamKey !== teamKey) return;
          const draggedPlayer = team.roster.find(x => x.id === draggedItem.id);
          if (!draggedPlayer) return;

          const targetRow = e.target.closest('.player-row');
          if (targetRow) {
            const targetPlayer = team.roster.find(x => String(x.id) === targetRow.getAttribute('data-id'));
            if (targetPlayer && targetPlayer.id !== draggedPlayer.id) {
              const tempStarter = draggedPlayer.isStarter;
              draggedPlayer.isStarter = targetPlayer.isStarter;
              targetPlayer.isStarter = tempStarter;
              if (!draggedPlayer.isStarter) { draggedPlayer.isGK = false; draggedPlayer.isCapt = false; }
              if (!targetPlayer.isStarter) { targetPlayer.isGK = false; targetPlayer.isCapt = false; }
              lineupErrors[teamKey] = '';
              state.lineupsConfirmed[teamKey] = false;
              render();
              return;
            }
          }

          if (draggedPlayer.isStarter !== isStarterList) {
            toggleStarterStatus(teamKey, draggedPlayer.id, isStarterList);
          }
        } : null
      }, ...players.map(renderPlayer));
    };

    return h('div', { class: 'lineup-col' },
      h('div', { style: 'display:flex; justify-content:space-between; align-items:center; gap: 8px; border-bottom: 2px solid var(--line); padding-bottom: 8px; margin-bottom: 12px;' },
        h('h3', { style: 'margin:0; border:none; padding:0;' }, team.name),
        ed
          ? h('button', { type: 'button', class: 'btn outline small', onclick: () => openRosterDialog(teamKey) }, 'Správa soupisky')
          : (currentRole === 'club' && state.phase === 0 ? h('span', { class: 'chip' }, 'Jen čtení') : null)
      ),
      h('div', { class: 'roster-header-bar' },
        h('h4', { class: 'roster-title' }, 'Základní sestava'),
        h('span', { class: 'chip ' + (starters.length === 11 ? 'ok' : 'warn') }, `${starters.length} / 11`)
      ),
      createDropZone(starters, true),
      h('div', { class: 'roster-header-bar' },
        h('h4', { class: 'roster-title' }, 'Náhradníci'),
        h('span', { class: 'chip' }, `${subs.length}`)
      ),
      createDropZone(subs, false),
      h('div', { style: 'margin-top: 24px; padding-top: 16px; border-top: 2px solid var(--line);' },
        h('h4', { class: 'roster-title', style: 'margin-bottom: 12px;' }, 'Realizační tým'),
        h('label', { class: 'staff-label' }, 'Vedoucí mužstva (Povinné)', h('input', {
          type: 'text', value: team.staff.manager, disabled: !ed,
          oninput: (e) => handleStaffInput(teamKey, 'manager', e.target),
          onchange: () => render()
        })),
        h('label', { class: 'staff-label' }, 'Trenér', h('input', {
          type: 'text', value: team.staff.coach, disabled: !ed,
          oninput: (e) => handleStaffInput(teamKey, 'coach', e.target),
          onchange: () => render()
        })),
        h('label', { class: 'staff-label' }, 'Lékař / Masér', h('input', {
          type: 'text', value: team.staff.doctor, disabled: !ed,
          oninput: (e) => handleStaffInput(teamKey, 'doctor', e.target),
          onchange: () => render()
        }))
      ),
      h('label', { class: 'lineup-confirm', style: 'margin-top: 16px;' },
        h('input', {
          type: 'checkbox',
          disabled: !ed,
          checked: state.lineupsConfirmed[teamKey],
          onchange: (e) => {
            if (e.target.checked) {
              const err = validateTeamLineup(teamKey);
              if (err) { e.target.checked = false; lineupErrors[teamKey] = err; render(); return; }
            }
            lineupErrors[teamKey] = '';
            state.lineupsConfirmed[teamKey] = e.target.checked;
            render();
          }
        }),
        'Sestava a realizační tým potvrzeny'
      ),
      lineupErrors[teamKey] ? h('p', { class: 'lineup-error', role: 'alert' }, lineupErrors[teamKey]) : null
    );
  }));
}

/* --- Dialog: Správa soupisky --- */
let editingTeam = null;
let tempRoster = [];

function getClubPoolPlayers(teamKey) {
  const dbMatch = getMatch(state.matchId);
  if (!dbMatch) return [];
  const clubId = teamKey === 'home' ? dbMatch.homeId : dbMatch.awayId;
  const usedIds = new Set(tempRoster.map(p => String(p.id)));
  const usedNames = new Set(tempRoster.map(p => p.name.trim().toLowerCase()));
  return getPlayersByClub(clubId).filter(
    p => !usedIds.has(String(p.id)) && !usedNames.has(p.name.trim().toLowerCase())
  );
}

function addPlayerFromPool(dbPlayer) {
  $('rost-error').textContent = '';
  let num = dbPlayer.number;
  if (tempRoster.some(p => p.number === num)) {
    num = 1;
    while (tempRoster.some(p => p.number === num)) num++;
  }
  tempRoster.push({
    id: dbPlayer.id,
    number: num,
    name: dbPlayer.name,
    isStarter: tempRoster.filter(p => p.isStarter).length < 11,
    isGK: false,
    isCapt: false
  });
  renderRosterForm();
}

function renderPoolSection() {
  const box = $('club-pool-section');
  if (!box || !editingTeam) return;

  const available = getClubPoolPlayers(editingTeam);
  box.replaceChildren(
    h('p', { class: 'pool-title' }, 'Hráči z kádru klubu k doplnění:'),
    available.length
      ? h('div', { class: 'pool-chips' }, ...available.map(p =>
          h('button', {
            type: 'button',
            class: 'pool-chip-btn',
            title: `Přidat hráče ${p.name} do zápisu`,
            onclick: () => addPlayerFromPool(p)
          }, `+ #${p.number} ${p.name} (${p.position})`)
        ))
      : h('p', { class: 'muted', style: 'font-size: 0.85rem;' }, 'Všichni registrovaní hráči klubu jsou již v nominaci.')
  );
}

function renderRosterForm() {
  tempRoster.sort((a, b) => a.number - b.number);
  $('roster-form').replaceChildren(...tempRoster.map((p, index) =>
    h('div', { class: 'roster-edit-row' },
      h('input', { type: 'number', value: p.number, min: 1, max: 99, onchange: (e) => p.number = Number(e.target.value) }),
      h('input', { type: 'text', value: p.name, onchange: (e) => p.name = e.target.value }),
      h('input', { type: 'checkbox', title: 'Základ', checked: p.isStarter, onchange: (e) => {
        p.isStarter = e.target.checked;
        if (!p.isStarter) { p.isGK = false; p.isCapt = false; }
        renderRosterForm();
      }}),
      h('input', { type: 'checkbox', title: 'Brankář', checked: p.isGK, disabled: !p.isStarter, onchange: (e) => p.isGK = e.target.checked }),
      h('input', { type: 'checkbox', title: 'Kapitán', checked: p.isCapt, disabled: !p.isStarter, onchange: (e) => p.isCapt = e.target.checked }),
      h('button', { type: 'button', class: 'del-btn', title: 'Odebrat ze zápisu', onclick: () => { tempRoster.splice(index, 1); renderRosterForm(); } }, '×')
    )
  ));
  renderPoolSection();
}

function openRosterDialog(teamKey) {
  editingTeam = teamKey;
  tempRoster = JSON.parse(JSON.stringify(state.teams[teamKey].roster));
  $('rost-title').textContent = `Správa soupisky – ${state.teams[teamKey].name}`;
  $('rost-error').textContent = '';
  renderRosterForm();
  $('roster-dialog').showModal();
}

if ($('add-pool-btn')) {
  $('add-pool-btn').onclick = () => {
    $('rost-error').textContent = '';
    const sel = $('pool-player-select');
    const dbPlayer = sel && sel.value ? getPlayer(sel.value) : null;
    if (!dbPlayer) return;

    let num = dbPlayer.number;
    if (tempRoster.some(p => p.number === num)) {
      num = 1;
      while (tempRoster.some(p => p.number === num)) num++;
    }
    tempRoster.push({
      id: dbPlayer.id, number: num, name: dbPlayer.name,
      isStarter: tempRoster.filter(p => p.isStarter).length < 11, isGK: false, isCapt: false
    });
    renderRosterForm();
  };
}

$('add-player-btn').onclick = () => {
  $('rost-error').textContent = '';
  const nameInput = $('new-p-name');
  const numInput = $('new-p-num');
  if (!nameInput.value.trim()) return;
  let desiredNum = Number(numInput.value);
  if (!desiredNum || tempRoster.some(p => p.number === desiredNum)) {
    if (desiredNum) $('rost-error').textContent = `Číslo ${desiredNum} je obsazené. Hráč dostal automatické číslo.`;
    desiredNum = 1;
    while (tempRoster.some(p => p.number === desiredNum)) desiredNum++;
  }
  tempRoster.push({
    id: Date.now(), number: desiredNum, name: nameInput.value.trim(),
    isStarter: tempRoster.filter(p => p.isStarter).length < 11, isGK: false, isCapt: false
  });
  numInput.value = '';
  nameInput.value = '';
  renderRosterForm();
};

$('rost-save').onclick = () => {
  const numbers = tempRoster.map(p => p.number);
  if (new Set(numbers).size !== numbers.length) return $('rost-error').textContent = 'Chyba: Dva hráči nesmí mít stejné číslo dresu!';
  if (tempRoster.filter(p => p.isStarter).length > 11) return $('rost-error').textContent = 'Chyba: V základní sestavě může být maximálně 11 hráčů!';
  if (tempRoster.filter(p => p.isCapt).length > 1) return $('rost-error').textContent = 'Chyba: Tým může mít maximálně jednoho kapitána!';
  if (tempRoster.filter(p => p.isStarter && p.isGK).length > 1) return $('rost-error').textContent = 'Chyba: V základní sestavě může být maximálně 1 brankář!';
  state.teams[editingTeam].roster = tempRoster;
  state.lineupsConfirmed[editingTeam] = false;
  lineupErrors[editingTeam] = '';
  $('roster-dialog').close();
  render();
};

$('rost-cancel').onclick = () => $('roster-dialog').close();