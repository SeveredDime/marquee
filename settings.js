// Marquee settings: what the settings page shows, and how saved settings are layered over the template.
// Every setting is still an environment variable underneath, so old templates and `docker run -e` keep working.
// Order of precedence: a value saved on the settings page > the template / environment variable > the built-in default.
'use strict';
const fs = require('fs');
const path = require('path');

// Field types: text, secret (never sent back to the browser), number, bool, select, list (one item per line,
// stored comma-separated) and pairs (one "name = value" per line, stored comma-separated).
const GROUPS = [
  {
    id: 'plex', title: 'Plex',
    intro: 'Where Marquee gets the posters for the slideshow and finds out what is playing. This is the only part you need; everything else is optional.',
    fields: [
      { key: 'PLEX_URL', label: 'Plex server address', type: 'text', def: 'http://localhost:32400', placeholder: 'http://192.168.1.100:32400',
        help: 'The address of your Plex server, including the port (usually 32400). Marquee checks it every few seconds for what is playing and loads your movie library from it once an hour.' },
      { key: 'PLEX_TOKEN', label: 'Plex token', type: 'secret', pair: 'PLEX_URL',
        help: 'Lets Marquee read your Plex server. It stays inside the container: the TV only ever sees pictures, never the token. Plex support article "Finding an authentication token" shows how to get it. For safety, if you change the Plex address you have to enter the token again.' },
      { key: 'LIBRARIES', label: 'Libraries for the slideshow', type: 'list', placeholder: 'Movies\n4K Movies',
        help: 'Which Plex movie libraries the idle slideshow draws posters from, one per line, named exactly as in Plex. Leave it empty to use every movie library. This only affects the slideshow; anything playing from any library still shows.' },
      { key: 'POLL_SECONDS', label: 'Check Plex every (seconds)', type: 'number', def: '5', min: 2, max: 60, advanced: true,
        help: 'How often Marquee asks Plex what is playing. Lower switches the screen faster when someone presses play; higher puts slightly less load on the Plex server. 5 is a good balance.' },
    ],
  },
  {
    id: 'screen', title: 'Screen and look',
    intro: 'How the poster screen looks, whatever it is showing.',
    fields: [
      { key: 'THEATER_NAME', label: 'Theater name', type: 'text', placeholder: 'My Home Theater', max: 40,
        help: 'Shown large across the top of the screen, like a cinema marquee. The current mode (Now Available, Now Playing and so on) moves underneath in smaller type. Leave it empty to keep just the mode heading at the top.' },
      { key: 'ROTATE', label: 'Rotate the display', type: 'select', def: '0',
        options: [['0', 'No rotation'], ['90', '90° clockwise'], ['180', '180° (upside down)'], ['270', '270° (90° counter-clockwise)']],
        help: 'For a TV mounted on its side whose player (Fire Stick, Google TV and so on) can only output landscape. Marquee turns the whole picture so it is upright on the wall. If your player can already output portrait, leave this at No rotation.' },
      { key: 'SLIDE_SECONDS', label: 'Seconds per poster', type: 'number', def: '30', min: 5, max: 3600,
        help: 'How long each poster stays up in the idle slideshow before fading to the next one. Has no effect while something is playing.' },
      { key: 'SHOW_TITLE', label: 'Show the title under the poster', type: 'bool', def: 'false',
        help: 'Adds the movie title as a big line under the poster. Off by default because the poster artwork already shows the title, and leaving it off makes the poster larger. TV episodes still show the episode line either way.' },
      { key: 'SHOW_SCORES', label: 'Show critic and audience scores', type: 'bool', def: 'true',
        help: 'Shows the scores Plex has for each movie (for example Rotten Tomatoes critics and audience) under the poster, on the slideshow and while playing.' },
      { key: 'SHOW_STUDIO', label: 'Show the studio', type: 'bool', def: 'true',
        help: 'Shows the studio (Warner Bros., A24 and so on) next to the year under the poster.' },
    ],
  },
  {
    id: 'playing', title: 'When something is playing',
    intro: 'What the screen does when someone presses play in Plex, and which stream wins when several people are watching at once.',
    fields: [
      { key: 'THEATER_PLAYERS', label: 'Theater players', type: 'list', placeholder: 'SHIELD Android TV',
        help: 'The Plex players in the room the poster is in, one per line. Use the player name as Plex shows it (part of the name is enough, not case-sensitive). Playback on these players gets the special treatment below and always beats streams anywhere else. Leave empty if you don\'t want any special treatment.' },
      { key: 'THEATER_MODE', label: 'During theater playback', type: 'select', def: 'black',
        options: [['black', 'Fade the screen to black'], ['poster', 'Show the Now Playing poster']],
        help: 'Fade to black keeps the poster from glowing while you watch (the TV stays on, the picture just goes dark). Show the poster treats the theater like any other player and shows what is playing with a progress bar and end time.' },
      { key: 'THEATER_FADE', label: 'What fades to black', type: 'select', def: 'all',
        options: [['all', 'Everything played in the theater'], ['movies', 'Movies only (TV shows get a poster)']],
        help: 'Only matters when the theater fades to black. Movies only lets TV episodes in the theater show their poster like any other stream. Either way the screen comes back by itself when playback ends, even if the player sits on its end or Up Next screen (after about 3 minutes without moving) or stays paused for 30 minutes.' },
      { key: 'LOCAL_FIRST', label: 'Home streams come first', type: 'bool', def: 'true',
        help: 'When on, anything playing on your home network wins over people watching your Plex remotely, so a friend streaming from across town doesn\'t take over the screen while the family is watching at home. Remote streams still show when nothing at home is playing.' },
      { key: 'HIDE_USER', label: 'Hide who is watching', type: 'bool', def: 'true',
        help: 'When off, the Now Playing screen shows "Watching: name" under the progress bar (and the same for game posters). Turn it off if you like seeing who is watching.' },
      { key: 'USER_NAMES', label: 'Friendly names for viewers', type: 'pairs', placeholder: 'jsmith = John\nkidsaccount = The Kids',
        help: 'Only used when viewers are shown. One per line: the Plex user name (or gamertag), an equals sign, then the name to show. Users not listed show their Plex name. The container log prints each Plex user name the first time they play something, so you can copy it from there.' },
      { key: 'HIDE_PLAYER', label: 'Hide the player name', type: 'bool', def: 'true',
        help: 'When off (and viewers are shown), the device name is added next to the viewer, e.g. "Watching: John on Living Room TV".' },
    ],
  },
  {
    id: 'filters', title: 'Slideshow filters',
    intro: 'Keep some movies out of the idle slideshow. These never stop anything from showing while it is actually being played.',
    fields: [
      { key: 'EXCLUDE_RATINGS', label: 'Leave out these ratings', type: 'list', placeholder: 'R\nNC-17',
        help: 'Content ratings to skip in the slideshow, one per line, as Plex shows them (R, NC-17, TV-MA, or a country rating like 18). Handy if kids walk past the poster. Also applies to Coming Soon posters and trailers.' },
      { key: 'EXCLUDE_RATINGS_HOURS', label: 'Only leave them out between', type: 'text', placeholder: '07-21',
        help: 'Optional hours, as start-end in 24-hour time, when the rating filter above applies. 07-21 hides those ratings from 7 AM to 9 PM and lets them back in at night. Overnight ranges like 21-07 work too. Leave empty to apply the filter all day.' },
      { key: 'INCLUDE_GENRES', label: 'Only these genres', type: 'list', placeholder: 'Comedy\nAnimation',
        help: 'If you list genres here, the slideshow only shows movies in at least one of them. Leave empty for every genre.' },
      { key: 'EXCLUDE_GENRES', label: 'Leave out these genres', type: 'list', placeholder: 'Horror',
        help: 'Movies in any of these genres are skipped in the slideshow, Coming Soon and trailers.' },
    ],
  },
  {
    id: 'custom', title: 'Your own posters and photos',
    intro: 'Pictures you drop in the Custom Posters folder (set in the Unraid template) are mixed into the slideshow.',
    fields: [
      { key: 'CUSTOM_EVERY', label: 'Show one of yours every N posters', type: 'number', def: '4', min: 0, max: 100,
        help: 'After every this many movie posters, one of your own images is shown with the Spotlight heading. 4 means one of yours, then four movies, and so on. 0 turns them off without emptying the folder.' },
      { key: 'CUSTOM_CAPTIONS', label: 'Use the file name as a caption', type: 'bool', def: 'true',
        help: 'Shows the file name under your picture, tidied up: Family_Photo.jpg is shown as "Family Photo". Turn off for no caption.' },
    ],
  },
  {
    id: 'radarr', title: 'Coming Soon and trailers (Radarr)',
    intro: 'With Radarr connected, the slideshow can include posters for movies that aren\'t out yet and play trailers between posters.',
    fields: [
      { key: 'RADARR_URL', label: 'Radarr address', type: 'text', placeholder: 'http://192.168.1.100:7878',
        help: 'The address of your Radarr, including the port. Leave empty to turn off Coming Soon and trailers.' },
      { key: 'RADARR_API_KEY', label: 'Radarr API key', type: 'secret', pair: 'RADARR_URL',
        help: 'Found in Radarr under Settings > General. Stays inside the container. If you change the Radarr address you have to enter the key again.' },
      { key: 'COMING_SOON_EVERY', label: 'Coming Soon poster every N posters', type: 'number', def: '6', min: 0, max: 100,
        help: 'After every this many posters, a movie that is monitored in Radarr but not released yet is shown with the Coming Soon heading and its release date. Older titles Radarr just hasn\'t found are left out. 0 turns Coming Soon off.' },
      { key: 'COMING_SOON_DAYS', label: 'Look ahead (days)', type: 'number', def: '120', min: 1, max: 730, advanced: true,
        help: 'How far ahead a release date can be and still count as Coming Soon. 120 is about four months.' },
      { key: 'TRAILERS_EVERY', label: 'Trailer every N posters', type: 'number', def: '8', min: 0, max: 100,
        help: 'After every this many posters, a trailer for a movie in your library plays with the Now Previewing heading, then the slideshow carries on. Trailers never play while anything is playing in Plex. 0 turns trailers off.' },
      { key: 'TRAILER_SOURCE', label: 'Where trailers come from', type: 'select', def: 'both',
        options: [['both', 'Local file first, YouTube if there isn\'t one'], ['files', 'Local trailer files only'], ['youtube', 'YouTube only']],
        help: 'Local files are trailer videos next to your movies (Movie-trailer.mp4, or a Trailers folder in the movie folder), read through the Movies Folder set in the template. YouTube trailers come from Radarr\'s trailer links and need internet on the TV.' },
      { key: 'TRAILER_MAX_SECONDS', label: 'Longest a trailer plays (seconds)', type: 'number', def: '150', min: 15, max: 600, advanced: true,
        help: 'A trailer is cut off after this long and the slideshow moves on.' },
      { key: 'TRAILER_MUTED', label: 'Play trailers muted', type: 'bool', def: 'true',
        help: 'Turn off to play trailers with sound. The TV browser has to allow it (in Fully Kiosk: Web Content Settings > Autoplay Videos, and Autoplay Audio where offered). If the browser blocks sound, trailers play silently.' },
      { key: 'TRAILER_VOLUME', label: 'Trailer volume', type: 'number', def: '60', min: 0, max: 100,
        help: 'Volume for trailers from 0 to 100, only used when trailers play with sound.' },
    ],
  },
  {
    id: 'ha', title: 'Home Assistant',
    intro: 'Needed for the Formula 1 screens and game posters. Marquee only reads from Home Assistant, it never changes anything there.',
    fields: [
      { key: 'HA_URL', label: 'Home Assistant address', type: 'text', placeholder: 'http://192.168.1.100:8123',
        help: 'The address of Home Assistant, including the port. Leave empty to turn off F1 and game posters.' },
      { key: 'HA_TOKEN', label: 'Home Assistant token', type: 'secret', pair: 'HA_URL',
        help: 'A long-lived access token, made in Home Assistant under your Profile > Security. Stays inside the container. If you change the Home Assistant address you have to enter the token again.' },
    ],
  },
  {
    id: 'f1', title: 'Formula 1',
    intro: 'Uses the F1 Sensor integration in Home Assistant. During a live session (or an F1 TV replay) the screen shows the leader, P2 and P3, flags and pop-ups. A theater movie still wins.',
    fields: [
      { key: 'F1_LEADER', label: 'Show the leader during sessions', type: 'bool', def: 'true',
        help: 'While a practice, qualifying, sprint or race is live, the posters are replaced by the leader\'s photo in team colours, with P2 and P3, the gaps, safety car and red flag banners, and pit stop and fastest lap pop-ups. Turn off to keep the posters during sessions.' },
      { key: 'F1_WINNER_MINUTES', label: 'Show the winner for (minutes)', type: 'number', def: '15', min: 0, max: 240,
        help: 'After a race or sprint ends, the winner and final podium stay up for this many minutes before the posters come back. 0 goes straight back to posters.' },
      { key: 'F1_CARDS_EVERY', label: 'Race-week cards every N posters', type: 'number', def: '8', min: 0, max: 100,
        help: 'During race week, a countdown to the race and the top five in the drivers\' championship are added to the slideshow after every this many posters. 0 turns them off.' },
      { key: 'HEADING_F1', label: 'Heading: race leader', type: 'text', def: 'Race Leader',
        help: 'Heading over the leader during a race or sprint. Other sessions say, for example, "Qualifying leader".' },
      { key: 'HEADING_F1_WINNER', label: 'Heading: winner', type: 'text', def: 'Race Winner', help: 'Heading over the winner screen after a race or sprint.' },
      { key: 'HEADING_F1_WEEK', label: 'Heading: countdown card', type: 'text', def: 'Race Week', help: 'Heading over the race-week countdown card.' },
      { key: 'HEADING_F1_STANDINGS', label: 'Heading: standings card', type: 'text', def: 'Championship', help: 'Heading over the drivers\' standings card.' },
      { key: 'F1_LEADER_ENTITY', label: 'Leader sensor', type: 'text', def: 'sensor.f1_drivers_top_three_p1', advanced: true,
        help: 'Only change these if your F1 Sensor entities have different ids. P2 and P3 are found by swapping the p1 at the end for p2 and p3.' },
      { key: 'F1_SESSION_ENTITY', label: 'Current session sensor', type: 'text', def: 'sensor.f1_current_session', advanced: true, help: 'Which session is on (practice, qualifying, sprint, race).' },
      { key: 'F1_STATUS_ENTITY', label: 'Session status sensor', type: 'text', def: 'sensor.f1_session_status', advanced: true, help: 'Whether the session is live, on a break or finished.' },
      { key: 'F1_DRIVERS_ENTITY', label: 'Driver list sensor', type: 'text', def: 'sensor.f1_driver_list', advanced: true, help: 'Names, team colours and photos of the drivers.' },
      { key: 'F1_LAP_ENTITY', label: 'Lap count sensor', type: 'text', def: 'sensor.f1_race_lap_count', advanced: true, help: 'The current lap shown next to the leader.' },
      { key: 'F1_POSITIONS_ENTITY', label: 'Driver positions sensor', type: 'text', def: 'sensor.f1_drivers_driver_positions', advanced: true, help: 'Gaps, pit stops and the fastest lap.' },
      { key: 'F1_TRACK_ENTITY', label: 'Track status sensor', type: 'text', def: 'sensor.f1_track_status', advanced: true, help: 'Safety car, virtual safety car, yellow and red flags.' },
      { key: 'F1_NEXT_RACE_ENTITY', label: 'Next race sensor', type: 'text', def: 'sensor.f1_next_race', advanced: true, help: 'Date, circuit and map for the countdown card.' },
      { key: 'F1_RACE_WEEK_ENTITY', label: 'Race week sensor', type: 'text', def: 'binary_sensor.f1_race_week', advanced: true, help: 'Turns the race-week cards on and off.' },
      { key: 'F1_REPLAY_ENTITY', label: 'Replay status sensor', type: 'text', def: 'sensor.f1_replay_status', advanced: true, help: 'Lets an F1 TV replay count as a live session.' },
      { key: 'F1_STANDINGS_ENTITY', label: 'Standings sensor', type: 'text', def: 'sensor.f1_driver_standings', advanced: true, help: 'The drivers\' championship for the standings card.' },
    ],
  },
  {
    id: 'games', title: 'Game posters',
    intro: 'Shows the game being played on Xbox or PlayStation, using Home Assistant\'s Xbox and PlayStation Network integrations. A playing game takes over the screen like a movie, below a theater movie and a live F1 session.',
    fields: [
      { key: 'GAME_XBOX_PLAYERS', label: 'Xbox players', type: 'list', placeholder: 'PlayerOne\nPlayerTwo',
        help: 'Gamertags to follow, one per line. When one of them is playing, the game\'s poster is shown. If two of them report the same game (everyone signed in on that console does), the one higher in this list is credited.' },
      { key: 'GAME_PSN_PLAYERS', label: 'PlayStation players', type: 'list', placeholder: 'PlayerThree',
        help: 'PlayStation online IDs to follow, one per line. PlayStation art is square, so it is framed on a poster-shaped card.' },
      { key: 'GAME_GATE_ENTITY', label: 'Only while this receiver is on a console', type: 'text', placeholder: 'media_player.theater_receiver',
        help: 'Optional. A Home Assistant entity with inputs, usually the AV receiver or TV in the poster\'s room. When set, games only show while it is on and switched to one of the console inputs below, so games played in other rooms are ignored. Leave empty to show a game whenever a listed player is playing anywhere.' },
      { key: 'GAME_GATE_SOURCES', label: 'Which input is which console', type: 'pairs', placeholder: 'XBOX Series X = xbox\nPS5 = playstation\nSwitch = switch',
        help: 'Only used with the receiver above. One per line: the input name exactly as Home Assistant lists it, an equals sign, then xbox, playstation or switch. The input decides which console\'s game is shown. The Switch shares no game info, so its input shows a "Now Playing on Nintendo Switch" card.' },
      { key: 'GAME_CARDS', label: 'Console card when no game is reported', type: 'bool', def: 'true',
        help: 'With a receiver set, a console input that is on but has no game reported (the Xbox home screen, or any Switch game) shows a console card. Turn off to keep the regular posters then.' },
      { key: 'HEADING_GAME', label: 'Heading: games', type: 'text', def: 'Now Playing', help: 'Heading over game posters and console cards.' },
    ],
  },
  {
    id: 'headings', title: 'Headings',
    intro: 'The line of text above the poster that says what the screen is showing. Leave any of them empty to go back to the default.',
    fields: [
      { key: 'HEADING_LIBRARY', label: 'Slideshow', type: 'text', def: 'Now Available', help: 'Over posters from your Plex library in the idle slideshow.' },
      { key: 'HEADING_PLAYING', label: 'Playing', type: 'text', def: 'Now Playing', help: 'Over the poster of whatever is playing in Plex.' },
      { key: 'HEADING_COMING_SOON', label: 'Coming Soon', type: 'text', def: 'Coming Soon', help: 'Over Radarr posters for movies that aren\'t out yet.' },
      { key: 'HEADING_TRAILER', label: 'Trailers', type: 'text', def: 'Now Previewing', help: 'While a trailer plays.' },
      { key: 'HEADING_CUSTOM', label: 'Your own pictures', type: 'text', def: 'Spotlight', help: 'Over pictures from your Custom Posters folder.' },
    ],
  },
  {
    id: 'advanced', title: 'Advanced',
    intro: 'Rarely needed.',
    fields: [
      { key: 'POSTER_WIDTH', label: 'Poster size from Plex (pixels wide)', type: 'number', def: '1080', min: 300, max: 2160, advanced: true,
        help: 'How wide Plex scales posters before sending them. 1080 is sharp on a 4K portrait TV. Lower it if the TV\'s browser is slow; higher rarely looks different.' },
    ],
  },
];

const FIELDS = new Map(GROUPS.flatMap(g => g.fields.map(f => [f.key, f])));
// Set only in the template: the port, folders, time zone and the settings password itself.
const TEMPLATE_ONLY = ['PORT', 'TZ', 'CUSTOM_DIR', 'MOVIES_DIR', 'CONFIG_DIR', 'SETTINGS_PASSWORD'];

const configDir = () => process.env.CONFIG_DIR || '/config';
const settingsFile = () => path.join(configDir(), 'marquee.json');

function readFile() {
  try {
    const j = JSON.parse(fs.readFileSync(settingsFile(), 'utf8'));
    const s = (j && typeof j.settings === 'object' && j.settings) || {};
    const out = {};
    for (const [k, v] of Object.entries(s)) if (FIELDS.has(k) && (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean')) out[k] = String(v);
    return out;
  } catch (e) { return {}; }
}
function writeFile(settings) {
  fs.mkdirSync(configDir(), { recursive: true });
  const tmp = settingsFile() + '.tmp';
  const body = { _about: 'Marquee settings, written by the settings page (http://<server>:8686/settings). Values here win over the Docker template.', version: 1, settings };
  fs.writeFileSync(tmp, JSON.stringify(body, null, 2) + '\n', { mode: 0o600 });
  fs.renameSync(tmp, settingsFile());
}
// Is the settings folder a mapped volume? If not, saved settings disappear when the container is recreated.
function persistent() {
  try {
    const dir = path.resolve(configDir());
    return fs.readFileSync('/proc/self/mountinfo', 'utf8').split('\n').some(l => (l.split(' ')[4] || '') === dir);
  } catch (e) { return true; }   // not Linux / can't tell
}

// Called first thing in the worker: remember the template's values, then lay saved settings over them.
let TEMPLATE = {}, SAVED = {};
function apply() {
  TEMPLATE = Object.assign({}, process.env);
  SAVED = readFile();
  for (const [k, v] of Object.entries(SAVED)) process.env[k] = v;
  return SAVED;
}

// What the page sees. Secrets only say whether they are set and where from.
function describe() {
  const val = k => {
    if (k in SAVED) return { value: SAVED[k], source: 'page' };
    if (TEMPLATE[k] !== undefined && TEMPLATE[k] !== '') return { value: TEMPLATE[k], source: 'template' };
    return { value: '', source: 'default' };
  };
  return GROUPS.map(g => ({ id: g.id, title: g.title, intro: g.intro, fields: g.fields.map(f => {
    const v = val(f.key);
    const o = { key: f.key, label: f.label, type: f.type, help: f.help, def: f.def || '', placeholder: f.placeholder || '', options: f.options, min: f.min, max: f.max, advanced: !!f.advanced, source: v.source,
      template: f.type === 'secret' ? !!TEMPLATE[f.key] : (TEMPLATE[f.key] || '') };
    if (f.type === 'secret') o.isSet = !!(v.value); else o.value = v.value;
    return o;
  }) }));
}

// Checks one incoming value. Returns [ok, cleanedValue or error message].
function clean(f, v) {
  if (v === null || v === undefined) v = '';
  if (typeof v === 'boolean') v = v ? 'true' : 'false';
  v = String(v);
  if (v.length > 4000) return [false, f.label + ' is too long'];
  if (/[\u0000-\u0008\u000b-\u001f]/.test(v)) return [false, f.label + ' has odd characters in it'];
  if (f.type === 'list' || f.type === 'pairs') v = v.split(/[\n,]/).map(s => s.trim()).filter(Boolean).map(s => f.type === 'pairs' ? s.replace(/\s*=\s*/, '=') : s).join(',');
  else v = v.trim();
  if (v === '') return [true, ''];
  if (f.type === 'number') { const n = Number(v); if (!/^\d+$/.test(v) || n < f.min || n > f.max) return [false, `${f.label} must be a whole number from ${f.min} to ${f.max}`]; }
  if (f.type === 'bool' && !/^(true|false)$/.test(v)) return [false, f.label + ' must be on or off'];
  if (f.type === 'select' && !f.options.some(o => o[0] === v)) return [false, f.label + ' has an unknown choice'];
  if (f.type === 'pairs' && v.split(',').some(p => !/^[^=]+=[^=]+$/.test(p))) return [false, f.label + ': each line needs a name, an equals sign and a value'];
  if (/_URL$/.test(f.key) && !/^https?:\/\/[^\s/]+/i.test(v)) return [false, f.label + ' must start with http:// or https://'];
  if (f.max && f.type === 'text' && v.length > f.max) return [false, `${f.label} can be at most ${f.max} characters`];
  return [true, v];
}

// Saves changes from the page. `values` = settings to set here, `reset` = keys handed back to the template.
function save(values, reset) {
  const next = Object.assign({}, SAVED);
  const errors = [];
  for (const k of reset || []) if (FIELDS.has(k)) delete next[k];
  for (const [k, raw] of Object.entries(values || {})) {
    const f = FIELDS.get(k);
    if (!f) continue;
    if (f.type === 'secret' && (raw === '' || raw === null)) continue;   // empty secret box = keep the current one
    const [ok, v] = clean(f, raw);
    if (!ok) errors.push(v); else next[k] = v;
  }
  // A token only goes to the address it was entered for: changing an address means typing its token again,
  // so nobody on the network can point Marquee at their own machine to collect your saved token.
  const eff = (o, k) => (k in o ? o[k] : (TEMPLATE[k] || ''));
  for (const f of FIELDS.values()) if (f.type === 'secret') {
    const url = FIELDS.get(f.pair);
    const norm = s => String(s || '').trim().replace(/\/+$/, '').toLowerCase();
    if (norm(eff(next, f.pair)) !== norm(eff(SAVED, f.pair)) && eff(SAVED, f.key) && !(values && values[f.key])) errors.push(`You changed the ${url.label}, so enter the ${f.label} again too`);
  }
  if (errors.length) return { ok: false, errors };
  writeFile(next);
  SAVED = next;
  return { ok: true };
}

// Only the current, saved address may be tested with the saved token.
function testTarget(service, url, token) {
  const map = { plex: ['PLEX_URL', 'PLEX_TOKEN'], ha: ['HA_URL', 'HA_TOKEN'], radarr: ['RADARR_URL', 'RADARR_API_KEY'] }[service];
  if (!map) return null;
  const cur = k => (k in SAVED ? SAVED[k] : (TEMPLATE[k] || FIELDS.get(k).def || ''));
  const norm = s => String(s || '').trim().replace(/\/+$/, '');
  url = norm(url || cur(map[0]));
  if (!token) token = norm(url).toLowerCase() === norm(cur(map[0])).toLowerCase() ? cur(map[1]) : '';
  return { url, token };
}

module.exports = { GROUPS, FIELDS, TEMPLATE_ONLY, apply, describe, save, testTarget, persistent, configDir, settingsFile, readFile };
