// "Is this dining location open right now?" is judged in the campus time zone,
// not the server's. Set CAMPUS_TZ in .env if the campus is not in US Eastern time.
const TZ = () => process.env.CAMPUS_TZ || 'America/New_York';

function nowTime() {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: TZ(), hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date());
  const get = (t) => parts.find((p) => p.type === t).value;
  return `${get('hour')}:${get('minute')}:${get('second')}`;
}

// open/close are MySQL TIME strings ('HH:MM:SS'); they compare correctly as strings.
// Handles hours that run past midnight (open 18:00, close 02:00).
function isOpenAt(open, close, now = nowTime()) {
  return open <= close ? now >= open && now < close : now >= open || now < close;
}

// 'HH:MM' or 'HH:MM:SS' -> 'HH:MM:SS', or null if invalid.
function normalizeTime(v) {
  const m = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/.exec(String(v ?? '').trim());
  return m ? `${m[1]}:${m[2]}:${m[3] || '00'}` : null;
}

module.exports = { nowTime, isOpenAt, normalizeTime };
