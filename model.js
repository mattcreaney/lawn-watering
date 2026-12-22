/* Toolamba lawn watering model, shared by the page (index.html) and the
   daily notification job in mattcreaney/lawn-watering-data.
   FAO-56 daily soil water balance per zone. Pure functions: pass the
   Open-Meteo forecast response (wx) and the watering log in. */
(function (root) {
  'use strict';
  const LOC = { name: 'Toolamba', lat: -36.488, lon: 145.336, tz: 'Australia/Melbourne' };
  const SOILS = { sand: { n: 'Sand', awc: 60, inf: 30 }, lsand: { n: 'Loamy sand', awc: 90, inf: 25 }, sloam: { n: 'Sandy loam', awc: 120, inf: 18 }, loam: { n: 'Loam', awc: 160, inf: 12 }, cloam: { n: 'Clay loam', awc: 170, inf: 7 }, clay: { n: 'Clay', awc: 160, inf: 4 } };
  const QUAL = { lean: { n: 'Lean: keep it alive, accept some browning', k: 0.85, p: 0.1 }, standard: { n: 'Standard home lawn', k: 1, p: 0 }, lush: { n: 'Lush and green, high use', k: 1.15, p: -0.1 } };
  const DN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const pd = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const nice = s => { const d = pd(s); return DN[d.getDay()] + ' ' + d.getDate() + ' ' + MN[d.getMonth()]; };
  const hh = h => { const a = h % 12 || 12; return a + (h < 12 ? ' am' : ' pm'); };
  const runTxt = m => m >= 60 ? Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + (m % 60) + ' min' : '') : m + ' min';

  function forecastUrl() {
    return 'https://api.open-meteo.com/v1/forecast?latitude=' + LOC.lat + '&longitude=' + LOC.lon +
      '&daily=et0_fao_evapotranspiration,precipitation_sum,precipitation_probability_max,temperature_2m_max,temperature_2m_min,wind_speed_10m_max' +
      '&hourly=precipitation,precipitation_probability,wind_speed_10m,temperature_2m' +
      '&current=temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m' +
      '&past_days=60&forecast_days=14&timezone=' + encodeURIComponent(LOC.tz);
  }
  function zoneParams(z) {
    const s = SOILS[z.soil] || SOILS.loam, q = QUAL[z.qual] || QUAL.standard, c = (+z.cool || 0) / 100;
    const TAW = s.awc * (+z.root || 150) / 1000, p = Math.min(0.6, Math.max(0.3, 0.5 - 0.1 * c + q.p));
    return { TAW, RAW: TAW * p, p, c, q, s };
  }
  // Kikuyu slows below ~16 °C daily mean and is semi-dormant near 10 °C; cool-season grass doesn't.
  function kc(zp, tmean) { const dorm = tmean <= 10 ? 0.4 : tmean >= 16 ? 1 : 0.4 + 0.6 * (tmean - 10) / 6; return zp.q.k * ((1 - zp.c) * 0.6 * dorm + zp.c * 0.8); }
  // Soil check: what you observe sets the root zone's state at the start of that day.
  const CHECKS = {
    soaked: { n: 'Soaked: screwdriver slides in full depth easily', d: zp => 0 },
    moist: { n: 'Moist: slides most of the way', d: zp => zp.RAW * 0.5 },
    drying: { n: 'Drying: stops about halfway', d: zp => zp.RAW },
    stressed: { n: 'Stressed: footprints stay or blue-grey tinge', d: zp => zp.RAW + 0.35 * (zp.TAW - zp.RAW) }
  };
  function appliedMm(e, z) { return e.mm != null ? +e.mm : (+e.min || 0) / 60 * (+z.rate || 12); }

  // opts.obs: { 'YYYY-MM-DD': { rain, et0 } } observed weather (SILO) used for past days.
  // opts.dry: Set of dates whose forecast rain is ignored (what-if: the rain doesn't come).
  // opts.live: { date, rain, asOf: 'HH:MM' } rain measured so far today (Shepparton Airport, on demand).
  function simulate(z, wx, log, extra, opts) {
    const obs = (opts && opts.obs) || null, dry = (opts && opts.dry) || null, live = (opts && opts.live) || null;
    const d = wx.daily, zp = zoneParams(z), today = wx.current.time.slice(0, 10), ti = d.time.indexOf(today);
    let D = 0; const days = [];
    for (let i = 0; i < d.time.length; i++) {
      const t = d.time[i], fc = i >= ti, tmax = d.temperature_2m_max[i], tmin = d.temperature_2m_min[i];
      let et0 = d.et0_fao_evapotranspiration[i] || 0, rain = d.precipitation_sum[i] || 0, src = fc ? 'forecast' : 'model';
      const prob = d.precipitation_probability_max[i];
      if (!fc && obs && obs[t]) { if (obs[t].rain != null) rain = +obs[t].rain; if (obs[t].et0 != null) et0 = +obs[t].et0; src = 'observed'; }
      let gauge = null, irr = 0, reset = false, check = null;
      for (const e of log || []) {
        if (e.date !== t) continue;
        if (e.kind === 'rain') { gauge = (gauge || 0) + (+e.mm || 0); continue; }   // your rain gauge, applies to every zone
        if (!(e.zone === 'all' || e.zone === z.id)) continue;
        if (e.kind === 'reset') reset = true;
        else if (e.kind === 'check') check = e.level;
        else irr += appliedMm(e, z) * (+z.eff || 80) / 100;
      }
      let nowRain = 0;
      if (gauge != null && i <= ti) { rain = gauge; src = 'gauge'; if (i === ti) nowRain = gauge; }
      const k = kc(zp, (tmax + tmin) / 2), etc = et0 * k;
      let rexp = rain; if (fc && src !== 'gauge') rexp = rain * (prob == null ? 0.7 : prob / 100) * (i - ti > 7 ? 0.7 : 1);
      if (i === ti && src !== 'gauge' && live && live.date === t && live.rain != null) {
        // Today: rain measured so far, plus the forecast for the hours still to come (weighted by chance).
        const H = +String(live.asOf || '00:00').slice(0, 2), h = wx.hourly || {};
        let rest = 0;
        if (h.precipitation) { for (let x = H + 1; x <= 23; x++) { const j = (h.time || []).indexOf(t + 'T' + String(x).padStart(2, '0') + ':00'); if (j >= 0) rest += (h.precipitation[j] || 0) * ((h.precipitation_probability[j] ?? 70) / 100); } }
        else rest = rexp * (23 - H) / 24;
        rexp = +live.rain + rest; rain = +live.rain + rest; nowRain = +live.rain; src = 'live';
      }
      if (dry && dry.has(t) && src !== 'gauge') rexp = 0;
      const peff = rexp < 2 ? 0 : rexp * 0.9;
      if (extra && extra[t]) irr += extra[t];
      if (reset) D = 0;
      if (check && CHECKS[check]) D = Math.min(zp.TAW, CHECKS[check].d(zp));
      const Ds = D, ks = D > zp.RAW ? Math.max(0, (zp.TAW - D) / (zp.TAW - zp.RAW)) : 1;
      D = Math.min(zp.TAW, Math.max(0, D - peff - irr + etc * ks));
      days.push({ t, fc, et0, k, etc, rain, rexp, prob, peff, irr, Ds, De: D, tmax, tmin, reset, check, src, nowRain, peffNow: nowRain < 2 ? 0 : nowRain * 0.9, i });
    }
    return { days, zp, ti, today };
  }

  function bestHour(wx, date, minutes) {
    const h = wx.hourly; let best = null;
    for (let H = 4; H <= 9; H++) {
      if (H + minutes / 60 > 10.01 && H > 4) continue;
      const idx = h.time.indexOf(date + 'T' + String(H).padStart(2, '0') + ':00'); if (idx < 0) continue;
      const sc = (h.wind_speed_10m[idx] || 0) + (h.precipitation_probability[idx] || 0) * 0.15 + Math.abs(H - 5.5) * 0.6;
      if (!best || sc < best.sc) best = { H, sc, w: h.wind_speed_10m[idx] };
    }
    return best || { H: 5, w: null };
  }

  function advise(z, wx, log, opts) {
    const s = simulate(z, wx, log, null, opts), { days, zp, ti } = s, nowH = +wx.current.time.slice(11, 13);
    let k = -1; for (let i = ti; i < days.length; i++) if (days[i].De > zp.RAW) { k = i; break; }
    const res = { s, k, kind: 'hold' };
    if (k < 0) { res.kind = 'none'; return res; }
    let wd = k;
    if (wd === ti && nowH >= 9) wd = Math.min(ti + 1, days.length - 1);
    const net = Math.max(days[wd].Ds, zp.RAW * 0.6), gross = net / ((+z.eff || 80) / 100), mins = Math.round(gross / (+z.rate || 12) * 60 / 5) * 5;
    let wait = null;
    for (let j = wd; j <= Math.min(k + 2, days.length - 1); j++) { const dd = days[j]; if ((dd.prob || 0) >= 70 && dd.rain * 0.9 >= net * 0.5 && j > ti) { wait = dd; break; } }
    const late = wd !== k;
    const bh = bestHour(wx, days[wd].t, mins);
    // Waiting for rain: if it doesn't come, water the morning after the rain day, enough to refill by then.
    let fb = null;
    if (wait) {
      const fi = Math.min(wait.i + 1, days.length - 1), s3 = simulate(z, wx, log, null, Object.assign({}, opts, { dry: new Set([wait.t]) }));
      const fnet = Math.max(s3.days[fi].Ds, zp.RAW * 0.6), fgross = fnet / ((+z.eff || 80) / 100), fmins = Math.round(fgross / (+z.rate || 12) * 60 / 5) * 5;
      fb = { i: fi, t: days[fi].t, net: fnet, gross: fgross, mins: fmins, bh: bestHour(wx, days[fi].t, fmins) };
    }
    const ex = {}; ex[days[wd].t] = net; const s2 = simulate(z, wx, log, ex, opts); let k2 = -1; for (let i = wd + 1; i < s2.days.length; i++) if (s2.days[i].De > zp.RAW) { k2 = i; break; }
    Object.assign(res, { kind: wait ? 'wait' : (wd === ti ? 'today' : 'later'), wd, net, gross, mins, wait, fb, bh, late, next: k2 > 0 ? s2.days[k2].t : null, severe: days[ti].Ds > zp.TAW * 0.8 });
    return res;
  }

  // Root zone % full right now: start of today minus watering logged today and rain measured so far today.
  function fullNow(a) { const { days, zp, ti } = a.s, td = days[ti]; return Math.round((1 - Math.max(0, td.Ds - td.irr - (td.peffNow || 0)) / zp.TAW) * 100); }

  // Short daily status for a notification: { title, body }.
  function summary(zones, wx, log, opts) {
    const today = wx.current.time.slice(0, 10), nowH = +wx.current.time.slice(11, 13);
    const rows = zones.map(z => ({ z, a: advise(z, wx, log, opts) }));
    const dayWordI = (a, i) => { const d = i - a.s.ti; return d === 0 ? 'today' : d === 1 ? 'tomorrow' : nice(a.s.days[i].t); };
    const dayWord = a => dayWordI(a, a.wd);
    const line = ({ z, a }) => {
      const f = z.name + ' ' + fullNow(a) + '% full';
      if (a.kind === 'none') return f + ' · no watering for 14 days';
      const amt = Math.round(a.gross) + ' mm (' + runTxt(a.mins) + ')';
      if (a.kind === 'wait') return f + ' · rain likely ' + dayWordI(a, a.wait.i) + ' (' + a.wait.prob + '%); if it doesn\'t come, water ' + dayWordI(a, a.fb.i) + ' from ' + hh(a.fb.bh.H) + ', ' + Math.round(a.fb.gross) + ' mm (' + runTxt(a.fb.mins) + ')';
      const time = a.wd === a.s.ti && a.bh.H <= nowH ? 'before 10 am' : 'from ' + hh(a.bh.H);
      return f + ' · water ' + dayWord(a) + ' ' + time + ', ' + amt;
    };
    const due = rows.filter(r => r.a.kind === 'today' || r.a.kind === 'later').sort((x, y) => x.a.wd - y.a.wd);
    let title;
    if (!due.length) title = rows.some(r => r.a.kind === 'wait') ? 'Lawn: hold off, rain likely' : 'Lawn: no watering needed';
    else if (due[0].a.wd === due[0].a.s.ti) title = 'Lawn: water ' + (due.length > 1 && due[1].a.wd === due[0].a.wd ? 'today' : due[0].z.name.toLowerCase() + ' today');
    else title = 'Lawn: next watering ' + dayWord(due[0].a);
    const td = rows[0].a.s.days[rows[0].a.s.ti];
    const wxLine = Math.round(td.tmax) + '° today' + (td.rain >= 1 ? ', ' + Math.round(td.rain) + ' mm rain ' + (td.prob ?? '?') + '%' : ', dry') + ' · ET₀ ' + td.et0.toFixed(1) + ' mm';
    return { title, body: rows.map(line).join('\n') + '\n' + wxLine, date: today };
  }

  const api = { LOC, SOILS, QUAL, CHECKS, forecastUrl, zoneParams, kc, appliedMm, simulate, bestHour, advise, fullNow, summary, nice, hh, runTxt };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.LawnModel = api;
})(typeof self !== 'undefined' ? self : this);
