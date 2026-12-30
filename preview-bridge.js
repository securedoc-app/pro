(function () {
  if (window.SecureDoc) return;
  var db = [];
  var ready = [];
  var context = { app: 'Vista previa', readOnly: false, capabilities: ['list', 'get', 'add', 'update', 'remove', 'watch', 'geo'], limits: { maxLimit: 500, maxWatchers: 5 } };
  function run() { ready.forEach(function (fn) { try { fn(context); } catch (e) { console.error(e); } }); }
  var S = {
    ready: function (cb) {
      if (typeof cb !== 'function') return;
      if (document.readyState === 'loading') ready.push(cb);
      else setTimeout(function () { try { cb(context); } catch (e) { console.error(e); } }, 0);
    },
    get context() { return context; },
    data: {
      list: function (o) { o = o || {}; var a = db.slice(); if (o.limit) a = a.slice(0, o.limit); return Promise.resolve(a); },
      get: function (id) { return Promise.resolve(db.find(function (x) { return x.id === id; }) || null); },
      add: function (x) { var id = 'p' + Date.now(); db.push(Object.assign({ id: id }, x)); return Promise.resolve({ id: id }); },
      update: function (id, p) { var x = db.find(function (y) { return y.id === id; }); if (x) Object.assign(x, p); return Promise.resolve(); },
      remove: function (id) { db = db.filter(function (x) { return x.id !== id; }); return Promise.resolve(); },
      watch: function (o, cb) { if (typeof cb === 'function') cb(db.slice()); return function () {}; },
      serverTimestamp: function () { return Promise.resolve(new Date().toISOString()); },
      now: function () { return new Date().toISOString(); }
    },
    files: {
      repos: function () { return Promise.resolve([]); },
      list: function () { return Promise.resolve([]); },
      read: function () { return Promise.resolve(''); },
      url: function () { return Promise.resolve(''); },
      save: function () { return Promise.resolve({}); },
      remove: function () { return Promise.resolve({}); },
      requestRepo: function () { return Promise.resolve(null); }
    },
    db: {
      apps: function () { return Promise.resolve([{ id: 'preview', name: 'Vista previa', mine: true }]); },
      list: function () { return Promise.resolve([]); },
      get: function () { return Promise.resolve(null); },
      add: function () { return Promise.resolve({ id: 'preview' }); },
      update: function () { return Promise.resolve(); },
      watch: function (appId, options, cb) { if (typeof options === 'function') cb = options; if (typeof cb === 'function') cb([]); return function () {}; }
    },
    geo: { current: function () { return Promise.resolve(null); } },
    api: { call: function () { return Promise.reject(new Error('Los servicios externos se prueban al abrir la app.')); } },
    openLink: function () { return Promise.resolve({ opened: false, preview: true }); }
  };
  window.SecureDoc = S;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();
})();
