/* === MODEL: Správa dat a pravidel aplikace (js/store.js) === */

const urlParams = new URLSearchParams(window.location.search);
const currentMatchId = urlParams.get('id') || '1003';

const STORAGE_KEY = 'facr-zapis-v1-' + currentMatchId;
const currentRole = localStorage.getItem('facr-role') || 'club';

const TYPE_LABEL = { goal: 'Gól', yellow: 'Žlutá karta', red: 'Červená karta', sub: 'Střídání' };
const PHASES = ['Před zápasem', '1. poločas', '2. poločas', 'Kontrola', 'Uzavření'];
const NEXT_LABEL = ['Zahájit zápis', 'Ukončit 1. poločas', 'Přejít ke kontrole', 'Uzavřít zápis', null];
const $ = (id) => document.getElementById(id);

function seed() {
  const dbMatch = getMatch(currentMatchId);
  if (!dbMatch) {
    alert('Chyba: Zápas nebyl v databázi nalezen!');
    return null;
  }

  const homeClub = getClub(dbMatch.homeId);
  const awayClub = getClub(dbMatch.awayId);

  const prepareRoster = (clubId) => {
    return getPlayersByClub(clubId).slice(0, 14).map((p, index) => ({
      id: p.id,
      name: p.name,
      number: p.number,
      isStarter: index < 11,
      isGK: index === 0,
      isCapt: index === 9
    }));
  };

  return {
    matchId: currentMatchId,
    phase: 0,
    lineupsConfirmed: { home: false, away: false },
    rewards: { fee: '', travel: '' },
    refereeReport: '',
    nextId: 1,
    teams: {
      home: {
        name: homeClub.name,
        roster: prepareRoster(homeClub.id),
        staff: { manager: homeClub.manager || '', coach: '', doctor: '' }
      },
      away: {
        name: awayClub.name,
        roster: prepareRoster(awayClub.id),
        staff: { manager: awayClub.manager || '', coach: '', doctor: '' }
      }
    },
    events: dbMatch.events ? [...dbMatch.events] : []
  };
}

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (s && s.teams && s.matchId === currentMatchId) return s;
  } catch (e) {}
  return seed();
}

let state = load();

/* --- Přístupová práva --- */
const canEditTeamLineup = (teamKey) => {
  if (state.phase !== 0) return false;
  if (currentRole === 'referee') return true;
  if (currentRole === 'club') {
    const user = typeof getCurrentUser === 'function' ? getCurrentUser() : null;
    const dbMatch = typeof getMatch === 'function' ? getMatch(state.matchId) : null;
    if (!user || !dbMatch) return false;
    const targetClubId = teamKey === 'home' ? dbMatch.homeId : dbMatch.awayId;
    return user.clubId === targetClubId;
  }
  return false;
};

const canEditEvents = () => currentRole === 'referee' && state.phase >= 1 && state.phase <= 3;

/* --- Výpočty a validace --- */
function score(events, maxMinute) {
  const r = { home: 0, away: 0 };
  for (const e of events) {
    if (e.type !== 'goal' || e.minute > maxMinute) continue;
    const scorer = e.goalKind === 'own' ? (e.team === 'home' ? 'away' : 'home') : e.team;
    r[scorer] += 1;
  }
  return r;
}

function getPlayerName(teamKey, num) {
  const p = state.teams[teamKey].roster.find(x => x.number === num);
  return p ? `#${num} ${p.name}` : `#${num} Neznámý`;
}

function validateTeamLineup(teamKey) {
  const team = state.teams[teamKey];
  const starters = team.roster.filter(p => p.isStarter);
  if (starters.length !== 11) return `V základní sestavě musí být přesně 11 hráčů (nyní ${starters.length}).`;
  if (starters.filter(p => p.isGK).length !== 1) return 'V základní sestavě musí být označen 1 brankář (B).';
  if (starters.filter(p => p.isCapt).length !== 1) return 'V základní sestavě musí být označen 1 kapitán (K).';
  if (team.staff.manager.trim() === '') return 'Vyplňte jméno vedoucího mužstva.';
  return '';
}

function checkEventsConsistency(events, teams) {
  const sorted = [...events].sort((a, b) => a.minute - b.minute || a.id - b.id);
  const errors = [];

  for (const teamKey of ['home', 'away']) {
    const team = teams[teamKey];
    const onPitch = new Set(team.roster.filter(p => p.isStarter).map(p => p.number));
    const subbedOut = new Set();
    const subbedIn = new Set();
    const ejected = new Set();
    const yellows = {};

    for (const e of sorted) {
      if (e.team !== teamKey) continue;
      const pName = getPlayerName(teamKey, e.playerNum);

      if (ejected.has(e.playerNum)) {
        errors.push(`${pName} už byl vyloučen a nemůže mít další událost v ${e.minute}. min.`);
        continue;
      }

      if (e.type === 'goal') {
        if (!onPitch.has(e.playerNum)) {
          errors.push(`${pName} nebyl v ${e.minute}. min na hřišti (nemůže vstřelit branku).`);
        }
      } else if (e.type === 'yellow') {
        yellows[e.playerNum] = (yellows[e.playerNum] || 0) + 1;
        if (yellows[e.playerNum] > 2) {
          errors.push(`${pName} má zapsané více než 2 žluté karty.`);
        }
      } else if (e.type === 'red') {
        if (!e.redReason || e.redReason.trim() === '') {
          errors.push(`Chybí důvod vyloučení u červené karty: ${pName}`);
        }
        ejected.add(e.playerNum);
        onPitch.delete(e.playerNum);
      } else if (e.type === 'sub') {
        const inName = getPlayerName(teamKey, e.playerInNum);
        if (!onPitch.has(e.playerNum)) {
          errors.push(`${pName} nebyl v ${e.minute}. min na hřišti (nelze vystřídat).`);
        }
        if (onPitch.has(e.playerInNum) || subbedIn.has(e.playerInNum) || subbedOut.has(e.playerInNum)) {
          errors.push(`${inName} už do utkání zasáhl nebo je na hřišti.`);
        }
        if (ejected.has(e.playerInNum)) {
          errors.push(`${inName} byl vyloučen a nemůže nastoupit.`);
        }
        onPitch.delete(e.playerNum);
        subbedOut.add(e.playerNum);
        onPitch.add(e.playerInNum);
        subbedIn.add(e.playerInNum);
      }
    }

    for (const [numStr, count] of Object.entries(yellows)) {
      const n = Number(numStr);
      if (count >= 2 && !ejected.has(n)) {
        errors.push(`Chybí červená karta po 2. ŽK: ${getPlayerName(teamKey, n)}`);
      }
    }
  }

  return errors;
}

function validate(s) {
  const checks = [
    { ok: s.lineupsConfirmed.home && s.lineupsConfirmed.away, label: 'Sestavy potvrzeny oběma kluby' },
    {
      ok: s.teams.home.staff.manager.trim() !== '' && s.teams.away.staff.manager.trim() !== '',
      label: 'Vyplněn vedoucí u obou mužstev'
    }
  ];

  const logicErrors = checkEventsConsistency(s.events, s.teams);
  checks.push({
    ok: logicErrors.length === 0,
    label: 'Pravidlová a časová správnost událostí',
    detail: logicErrors.join(' | ')
  });

  if (currentRole === 'referee') {
    checks.push({ ok: s.rewards.fee !== '' && s.rewards.travel !== '', label: 'Odměny rozhodčích uloženy' });
  }
  return checks;
}

/* --- Pomocník pro tvorbu DOM elementů --- */
function h(tag, props, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (v === true) el.setAttribute(k, '');
    else if (v !== false && v != null) el.setAttribute(k, v);
  }
  for (const c of children.flat()) if (c != null && c !== false) el.append(c);
  return el;
}