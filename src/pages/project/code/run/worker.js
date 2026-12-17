part(() => {
    /* --- 실행 (간이 시뮬레이터): 안전하게 작업자(Worker)에서 계산하고, 핀 값을 미리보기에 재생 --- */
    const WORKER_SRC = `
self.onmessage = function (e) {
  var d = e.data, events = [], t = 0, LIMIT = d.limit, CAP = 3000, inputs = d.inputs, reason = 'end';
  function ev(a) { events.push(a); if (events.length > CAP) throw 'cap'; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  var api = {
    HIGH: 1, LOW: 0, INPUT: 0, OUTPUT: 1, INPUT_PULLUP: 2, LED_BUILTIN: 13, A0: 14, A1: 15, A2: 16, A3: 17, A4: 18, A5: 19, PI: Math.PI,
    pinMode: function (p, m) { ev([t, 'm', p, m]); },
    digitalWrite: function (p, v) { ev([t, 'd', p, v ? 1 : 0]); },
    analogWrite: function (p, v) { ev([t, 'a', p, clamp(+v || 0, 0, 255) / 255]); },
    digitalRead: function (p) { var v = inputs[p]; return v == null ? 0 : v; },
    analogRead: function (p) { var v = inputs[p]; return v == null ? 512 : v; },
    tone: function (p) { ev([t, 'a', p, .5]); }, noTone: function (p) { ev([t, 'a', p, 0]); },
    millis: function () { return Math.floor(t); }, micros: function () { return Math.floor(t * 1000); },
    delay: function* (ms) { yield +ms || 0; }, delayMicroseconds: function* (us) { yield (+us || 0) / 1000; },
    map: function (x, a, b, c, d2) { return Math.trunc((x - a) * (d2 - c) / (b - a) + c); },
    constrain: clamp, min: Math.min, max: Math.max, abs: Math.abs, pow: Math.pow, sqrt: Math.sqrt, sin: Math.sin, cos: Math.cos, tan: Math.tan,
    random: function (a, b) { if (b == null) { b = a; a = 0; } return a + Math.floor(Math.random() * (b - a)); },
    randomSeed: function () {}, F: function (s) { return s; }, __t: Math.trunc, pulseIn: function () { return 0; },
    Serial: { begin: function () {}, print: function (x) { ev([t, 's', String(x), 0]); }, println: function (x) { ev([t, 's', x === undefined ? '' : String(x), 1]); } }
  };
  if (d.pins) for (var pk in d.pins) api[pk] = d.pins[pk];
  try {
    api.__servo = function () { var pin, deg = 90; var put = function (v) { deg = clamp(+v || 0, 0, 180); if (pin != null) ev([t, 'v', pin, deg]); };
      return { attach: function (p) { pin = p; put(deg); }, write: function (v) { if (v > 200) put((v - 544) / 1856 * 180); else put(v); }, writeMicroseconds: function (us) { put((us - 544) / 1856 * 180); }, read: function () { return Math.round(deg); }, attached: function () { return pin != null; }, detach: function () { pin = null; } }; };
    var names = Object.keys(api);
    var prog = new Function(names.join(','), d.js).apply(null, names.map(function (k) { return api[k]; }));
    var drive = function (g) { var r = g.next(); while (!r.done) { t += r.value; if (t > LIMIT) return false; r = g.next(); } return true; };
    var ok = true;
    if (prog.setup) ok = drive(prog.setup());
    var idle = 0;
    while (ok && prog.loop) { var t0 = t; ok = drive(prog.loop()); if (t === t0) { if (++idle > 3000) { reason = 'nodelay'; break; } } else idle = 0; }
  } catch (err) { if (err === 'cap') reason = 'cap'; else { self.postMessage({ error: String(err && err.message || err) }); return; } }
  self.postMessage({ events: events, end: Math.min(t, LIMIT), reason: reason });
};`;
});
