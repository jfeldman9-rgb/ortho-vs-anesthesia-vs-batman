/* Track generation for Ortho vs Anesthesia vs Batman.
   Closed stadium circuits with chicanes, bridges, alleys, and a plant bulge.
   Pure data + math so it can be audited in Node and driven in the browser. */
(function (root) {
  'use strict';

  var GR = root.GR = root.GR || {};

  GR.clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };

  GR.wrapAngle = function (a) {
    var PI2 = Math.PI * 2;
    while (a > Math.PI) a -= PI2;
    while (a < -Math.PI) a += PI2;
    return a;
  };

  function smoothstep(t) {
    t = GR.clamp(t, 0, 1);
    return t * t * (3 - 2 * t);
  }

  function window01(u, a, b) {
    var fade = 0.1;
    if (u <= a || u >= b) return 0;
    return Math.min(smoothstep((u - a) / fade), smoothstep((b - u) / fade));
  }

  function pushLine(pts, x0, z0, x1, z1, zone, width, yFn, offFn) {
    var dx = x1 - x0;
    var dz = z1 - z0;
    var len = Math.hypot(dx, dz) || 1;
    var n = Math.max(2, Math.ceil(len / 3));
    var rx = dz / len;
    var rz = -dx / len;
    for (var i = 0; i < n; i++) {
      var u = i / n;
      var off = offFn ? offFn(u) : 0;
      var y = yFn ? yFn(u) : 0;
      var w = typeof width === 'function' ? width(u) : width;
      pts.push({
        x: x0 + dx * u + rx * off,
        z: z0 + dz * u + rz * off,
        y: y,
        zone: zone,
        width: w
      });
    }
  }

  function pushArc(pts, cx, cz, a0, a1, r, zone, width, yFn) {
    var len = Math.abs(a1 - a0) * r;
    var n = Math.max(2, Math.ceil(len / 3));
    for (var i = 0; i < n; i++) {
      var u = i / n;
      var a = a0 + (a1 - a0) * u;
      pts.push({
        x: cx + r * Math.cos(a),
        z: cz + r * Math.sin(a),
        y: yFn ? yFn(u) : 0,
        zone: zone,
        width: width
      });
    }
  }

  function buildStadium(cfg) {
    var hx = cfg.hx;
    var hz = cfg.hz;
    var r = cfg.r;
    var pts = [];
    var southZ = -(hz + r);
    var northZ = hz + r;
    var eastX = hx + r;
    var westX = -(hx + r);

    pushLine(
      pts, -hx, southZ, hx, southZ,
      cfg.southZone, cfg.southWidth,
      null,
      function (u) { return (cfg.southOff || 0) * Math.sin((u - 0.52) * Math.PI * 2) * window01(u, 0.52, 0.96); }
    );
    pushArc(pts, hx, -hz, -Math.PI / 2, 0, r, cfg.seZone, cfg.cornerWidth);
    pushLine(
      pts, eastX, -hz, eastX, hz,
      cfg.eastZone, cfg.eastWidth,
      null,
      function (u) { return (cfg.eastBulge || 0) * Math.sin(u * Math.PI) * window01(u, 0.12, 0.88); }
    );
    pushArc(pts, hx, hz, 0, Math.PI / 2, r, cfg.neZone, cfg.cornerWidth);
    pushLine(
      pts, hx, northZ, -hx, northZ,
      'bridge', cfg.bridgeWidth,
      function (u) { return Math.sin(u * Math.PI) * cfg.bridgeHeight; }
    );
    pushArc(pts, -hx, hz, Math.PI / 2, Math.PI, r, cfg.nwZone, cfg.cornerWidth);
    pushLine(
      pts, westX, hz, westX, -hz,
      'alley', cfg.alleyWidth,
      null,
      function (u) { return -(cfg.alleyIn || 0) * Math.sin(u * Math.PI) * window01(u, 0.15, 0.85); }
    );
    pushArc(pts, -hx, -hz, Math.PI, Math.PI * 1.5, r, cfg.swZone, cfg.cornerWidth);

    var zTarget = southZ;
    var best = 0;
    var bestD = 1e18;
    for (var i = 0; i < pts.length; i++) {
      var d = pts[i].x * pts[i].x + (pts[i].z - zTarget) * (pts[i].z - zTarget);
      if (d < bestD) { bestD = d; best = i; }
    }
    pts = pts.slice(best).concat(pts.slice(0, best));

    var n = pts.length;
    for (var s = 0; s < n; s++) {
      var prev = pts[(s - 1 + n) % n];
      var next = pts[(s + 1) % n];
      var tx = next.x - prev.x;
      var tz = next.z - prev.z;
      var L = Math.hypot(tx, tz) || 1;
      pts[s].tx = tx / L;
      pts[s].tz = tz / L;
      pts[s].rx = pts[s].tz;
      pts[s].rz = -pts[s].tx;
    }

    var dist = 0;
    pts[0].dist = 0;
    for (var k = 1; k < n; k++) {
      dist += Math.hypot(pts[k].x - pts[k - 1].x, pts[k].z - pts[k - 1].z);
      pts[k].dist = dist;
    }
    var closing = Math.hypot(pts[0].x - pts[n - 1].x, pts[0].z - pts[n - 1].z);
    var total = dist + closing;

    for (var c = 0; c < n; c++) {
      var a = pts[c];
      var b = pts[(c + 1) % n];
      var seg = (c === n - 1) ? closing : (b.dist - a.dist);
      var dh = GR.wrapAngle(Math.atan2(b.tx, b.tz) - Math.atan2(a.tx, a.tz));
      a.curv = Math.abs(dh) / Math.max(0.001, seg);
      a.t = a.dist / total;
      var inward = Math.min(a.width * 0.28, a.curv * 420);
      a.lx = a.x - a.rx * inward;
      a.lz = a.z - a.rz * inward;
      a.hd = Math.atan2(a.tx, a.tz);
    }

    var minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
    for (var b2 = 0; b2 < n; b2++) {
      minX = Math.min(minX, pts[b2].x); maxX = Math.max(maxX, pts[b2].x);
      minZ = Math.min(minZ, pts[b2].z); maxZ = Math.max(maxZ, pts[b2].z);
    }

    return {
      id: cfg.id,
      name: cfg.name,
      subtitle: cfg.subtitle,
      laps: 3,
      sky: cfg.sky,
      fog: cfg.fog,
      fogDensity: cfg.fogDensity,
      hemiSky: cfg.hemiSky,
      hemiGround: cfg.hemiGround,
      moon: cfg.moon,
      seed: cfg.seed,
      samples: pts,
      total: total,
      bounds: { minX: minX, maxX: maxX, minZ: minZ, maxZ: maxZ },
      signs: cfg.signs,
      zones: cfg.zoneCopy
    };
  }

  GR.pointAt = function (track, dist) {
    var S = track.samples;
    var n = S.length;
    var total = track.total;
    dist = ((dist % total) + total) % total;
    var i0, i1, seg, rel;
    if (dist >= S[n - 1].dist) {
      i0 = n - 1;
      i1 = 0;
      seg = total - S[n - 1].dist;
      rel = dist - S[n - 1].dist;
    } else {
      var lo = 0, hi = n - 1;
      while (lo < hi) {
        var mid = (lo + hi) >> 1;
        if (S[mid].dist < dist) lo = mid + 1;
        else hi = mid;
      }
      i1 = lo;
      i0 = (i1 - 1 + n) % n;
      var a0 = S[i0];
      var b0 = S[i1];
      seg = b0.dist - a0.dist;
      if (seg <= 0) seg = total - a0.dist + b0.dist;
      rel = dist - a0.dist;
      if (rel < 0) rel += total;
    }
    var a = S[i0];
    var b = S[i1];
    var u = seg > 0 ? GR.clamp(rel / seg, 0, 1) : 0;
    function lp(p, q) { return p + (q - p) * u; }
    var x = lp(a.x, b.x);
    var z = lp(a.z, b.z);
    var y = lp(a.y, b.y);
    var tx = lp(a.tx, b.tx);
    var tz = lp(a.tz, b.tz);
    var L = Math.hypot(tx, tz) || 1;
    tx /= L; tz /= L;
    var rx = tz, rz = -tx;
    var width = lp(a.width, b.width);
    var curv = lp(a.curv, b.curv);
    var inward = Math.min(width * 0.28, curv * 420);
    return {
      x: x, z: z, y: y, tx: tx, tz: tz, rx: rx, rz: rz,
      width: width, curv: curv,
      lx: x - rx * inward, lz: z - rz * inward,
      index: i0, t: dist / total, dist: dist,
      zone: u < 0.5 ? a.zone : b.zone,
      hd: Math.atan2(tx, tz)
    };
  };

  GR.project = function (track, x, z, hint) {
    var S = track.samples;
    var N = S.length;
    hint = hint || 0;
    var bestI = hint;
    var bestD = 1e18;
    function search(from, to) {
      for (var k = from; k <= to; k++) {
        var i = (k % N + N) % N;
        var dx = x - S[i].x;
        var dz = z - S[i].z;
        var d = dx * dx + dz * dz;
        if (d < bestD) { bestD = d; bestI = i; }
      }
    }
    search(hint - 48, hint + 48);
    if (bestD > 625) {
      bestD = 1e18;
      search(0, N - 1);
    }
    var bestSegD = 1e18;
    var chosen = bestI;
    var px = S[bestI].x, pz = S[bestI].z, lat = 0, along = S[bestI].dist;
    var candidates = [bestI, (bestI - 1 + N) % N];
    for (var c = 0; c < candidates.length; c++) {
      var i = candidates[c];
      var a = S[i];
      var b = S[(i + 1) % N];
      var abx = b.x - a.x;
      var abz = b.z - a.z;
      var L2 = abx * abx + abz * abz || 1;
      var u = ((x - a.x) * abx + (z - a.z) * abz) / L2;
      if (u < 0) u = 0; else if (u > 1) u = 1;
      var qx = a.x + abx * u;
      var qz = a.z + abz * u;
      var ddx = x - qx;
      var ddz = z - qz;
      var d = ddx * ddx + ddz * ddz;
      if (d < bestSegD) {
        bestSegD = d;
        chosen = i;
        px = qx; pz = qz;
        lat = ddx * a.rx + ddz * a.rz;
        var segLen = Math.sqrt(L2);
        along = a.dist + u * segLen;
        if (along >= track.total) along -= track.total;
      }
    }
    var s = S[chosen];
    var t = along / track.total;
    if (t >= 1) t -= 1;
    return {
      index: chosen,
      t: t,
      dist: along,
      x: px, z: pz, y: s.y,
      lateral: lat,
      width: s.width,
      tx: s.tx, tz: s.tz,
      rx: s.rx, rz: s.rz,
      zone: s.zone,
      lx: s.lx, lz: s.lz,
      curv: s.curv,
      hd: s.hd
    };
  };

  GR.auditTrack = function (track) {
    var S = track.samples;
    var n = S.length;
    var issues = [];
    if (!(track.total > 500 && track.total < 2200)) issues.push('length ' + track.total.toFixed(1));
    var minW = 1e9, maxTurn = 0, minSep = 1e9;
    for (var i = 0; i < n; i++) {
      if (!isFinite(S[i].x) || !isFinite(S[i].z) || !isFinite(S[i].y)) issues.push('nan at ' + i);
      if (S[i].width < 9) issues.push('narrow ' + S[i].width.toFixed(2) + ' @' + i);
      minW = Math.min(minW, S[i].width);
      var dh = Math.abs(GR.wrapAngle(S[(i + 1) % n].hd - S[i].hd));
      maxTurn = Math.max(maxTurn, dh);
      if (dh > 0.7) issues.push('sharp ' + dh.toFixed(2) + ' @' + i);
      var jStart = i + 18;
      var jEnd = i + n - 18;
      for (var j = jStart; j < jEnd; j++) {
        var jj = j % n;
        var dx = S[i].x - S[jj].x;
        var dz = S[i].z - S[jj].z;
        var d = Math.hypot(dx, dz);
        var need = (S[i].width + S[jj].width) * 0.5 + 6;
        if (d < need && d < minSep) minSep = d;
        if (d < need) {
          issues.push('close ' + d.toFixed(1) + ' i' + i + ' j' + jj);
          if (issues.length > 8) break;
        }
      }
      if (issues.length > 8) break;
    }
    return {
      id: track.id,
      samples: n,
      length: Math.round(track.total),
      minWidth: minW,
      maxTurnDeg: Math.round(maxTurn * 180 / Math.PI),
      issues: issues
    };
  };

  var ZONE_COPY = {
    plaza: 'GOTHAM GENERAL PLAZA',
    downtown: 'CATHEDRAL DISTRICT',
    bridge: 'MERCY BRIDGE',
    alley: 'VAPOR ALLEY',
    plant: 'HALOGEN WORKS',
    docks: 'CHEMICAL DOCKS'
  };

  function signsMercy() {
    return [
      { text: 'GOTHAM GENERAL', sub: 'NIGHT ENTRANCE', zone: 'plaza', fg: '#d9fff6', bg: '#071c19' },
      { text: 'MERCY MILE', sub: 'KEEP LEFT OF THE SAW', zone: 'plaza', fg: '#ffe7c2', bg: '#1a1208' },
      { text: 'NO CODES', sub: 'ON THE STRAIGHT', zone: 'downtown', fg: '#ffe1ea', bg: '#240814' },
      { text: 'SEVO & SODA', sub: 'OPEN TILL INDUCTION', zone: 'downtown', fg: '#d7fff4', bg: '#06221e' },
      { text: 'ORTHO BROS GYM', sub: 'HAMMERS WELCOME', zone: 'downtown', fg: '#ffd0b0', bg: '#241106' },
      { text: 'CATHEDRAL APTS', sub: 'QUIET HOURS NEVER', zone: 'downtown', fg: '#d5e4ff', bg: '#0b1020' },
      { text: 'VAPOR ALLEY', sub: 'WATCH YOUR AIRWAY', zone: 'alley', fg: '#e7e2ff', bg: '#120c20' },
      { text: 'CALL ROOM 4', sub: 'LIGHTS OUT, LEAD ON', zone: 'alley', fg: '#fff1c9', bg: '#201808' },
      { text: 'NIGHT SHIFT CAFE', sub: 'COFFEE > CONSULTS', zone: 'plaza', fg: '#ffe9c4', bg: '#1c1208' },
      { text: 'BRIDGE 12', sub: 'WEIGHT LIMIT: EGO', zone: 'bridge', fg: '#d5f1ff', bg: '#07141e' }
    ];
  }

  function signsHalogen() {
    return [
      { text: 'HALOGEN WORKS', sub: 'DO NOT LICK THE FOG', zone: 'plant', fg: '#d9ffe8', bg: '#04180e' },
      { text: 'CHEMICAL DOCKS', sub: 'SLIPPERY WHEN SEVO', zone: 'docks', fg: '#d5fff6', bg: '#041816' },
      { text: 'BONE & JOINT', sub: 'WALK-INS REDUCED', zone: 'docks', fg: '#ffd2b8', bg: '#241006' },
      { text: 'CAST IRON BAR', sub: 'IMMOBILIZE THIRST', zone: 'plant', fg: '#ffe7c0', bg: '#1c1408' },
      { text: 'STEAM DISTRICT', sub: 'VENT RESPONSIBLY', zone: 'alley', fg: '#eeeaff', bg: '#140e22' },
      { text: 'REDUCE THE LEAD', sub: 'NOT THE RADIUS', zone: 'alley', fg: '#ffd0cc', bg: '#240c0c' },
      { text: 'NITROUS NIGHTS', sub: 'LAUGHING NOT ALLOWED', zone: 'plant', fg: '#ddfff5', bg: '#062018' },
      { text: 'PERMIT? NEVER', sub: 'THE BRIDGE STAYS', zone: 'bridge', fg: '#d7ecff', bg: '#07131c' },
      { text: 'GOTHAM GENERAL', sub: 'EAST LOADING', zone: 'docks', fg: '#d9fff6', bg: '#071c19' },
      { text: 'SCREW DEPOT', sub: 'RODS SOLD SEPARATELY', zone: 'plant', fg: '#ffe1c4', bg: '#201408' }
    ];
  }

  GR.buildTracks = function () {
    var mercy = buildStadium({
      id: 'mercy',
      name: 'Mercy Mile',
      subtitle: 'Cathedral canyons, a wet bridge, and an alley that is not up to code.',
      hx: 108, hz: 64, r: 40,
      southWidth: 18, eastWidth: 16, bridgeWidth: 16, alleyWidth: 12, cornerWidth: 15,
      southZone: 'plaza', seZone: 'downtown', eastZone: 'downtown', neZone: 'downtown',
      nwZone: 'alley', swZone: 'plaza',
      southOff: 11, eastBulge: 0, alleyIn: 7, bridgeHeight: 9,
      sky: 0x070910, fog: 0x0b1222, fogDensity: 0.0068,
      hemiSky: 0x2a3d62, hemiGround: 0x121018, moon: 0xc9d7ff,
      seed: 11,
      signs: signsMercy(),
      zoneCopy: ZONE_COPY
    });
    var halogen = buildStadium({
      id: 'halogen',
      name: 'Halogen Works',
      subtitle: 'Chemical docks, a mean alley, and a bridge nobody permitted.',
      hx: 74, hz: 108, r: 28,
      southWidth: 15, eastWidth: 14, bridgeWidth: 14, alleyWidth: 11, cornerWidth: 13,
      southZone: 'docks', seZone: 'docks', eastZone: 'plant', neZone: 'plant',
      nwZone: 'alley', swZone: 'docks',
      southOff: 9, eastBulge: 38, alleyIn: 6, bridgeHeight: 12,
      sky: 0x06110d, fog: 0x07160f, fogDensity: 0.0082,
      hemiSky: 0x1d4036, hemiGround: 0x10140f, moon: 0xbfe8d2,
      seed: 29,
      signs: signsHalogen(),
      zoneCopy: ZONE_COPY
    });
    return [mercy, halogen];
  };

  GR.zoneLabel = function (track, zone) {
    return (track.zones && track.zones[zone]) || zone.toUpperCase();
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = GR;
  }
})(typeof window !== 'undefined' ? window : globalThis);
