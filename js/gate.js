/* gate: на GitHub/тесте требует одноразовый инвайт-код */
(function () {
  var ACCESS_KEY = 'stflood_access_ok';
  var USER_KEY = 'stflood_access_user';
  var SESSION_KEY = 'stflood_session';

  /*
   * Локальный запасной список (если SQL ещё не настроен).
   * Основной режим: одноразовые инвайты в Supabase (таблица test_invites).
   */
  var CODES = [
    {
      code: 'STFLOOD-TEST',
      name: 'The Last Couteaux',
      role: 'creator',
      roleTitle: 'Создатель сайта',
      avatar: 'img/tlcava.png',
      description: 'Тестовый аккаунт'
    }
  ];

  function isLocal() {
    // Для тестовой версии гейт работает везде.
    return false;
  }

  function inHtmlDir() {
    var p = location.pathname.replace(/\\\\/g,'/').toLowerCase();
    return p.indexOf('/html/') !== -1;
  }

  function isCodePage() {
    var p = location.pathname.toLowerCase();
    return p.endsWith('/code.html') || p === '/code.html' || p.endsWith('code.html');
  }

  function getSavedUser() {
    try {
      var raw = sessionStorage.getItem(USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }

  function unlocked() {
    try { return sessionStorage.getItem(ACCESS_KEY) === '1'; } catch (e) { return false; }
  }

  function findByCode(value) {
    var v = String(value || '').trim();
    if (!v) return null;
    for (var i = 0; i < CODES.length; i++) {
      if (CODES[i] && CODES[i].code === v) return CODES[i];
    }
    return null;
  }

  function makeTestId(entry) {
    var base = String((entry.code || '') + '|' + (entry.name || '') + '|' + Date.now()).toLowerCase();
    var hash = 0;
    for (var i = 0; i < base.length; i++) {
      hash = ((hash << 5) - hash) + base.charCodeAt(i);
      hash |= 0;
    }
    return 'test_' + Math.abs(hash);
  }

  function saveUser(entry) {
    var safe = {
      name: entry.name || '',
      role: entry.role || '',
      roleTitle: entry.roleTitle || '',
      avatar: entry.avatar || '',
      description: entry.description || '',
      unlockedAt: new Date().toISOString()
    };
    try {
      sessionStorage.setItem(ACCESS_KEY, '1');
      sessionStorage.setItem(USER_KEY, JSON.stringify(safe));

      var session = {
        id: makeTestId(entry),
        nick: entry.name || 'Тестер',
        role: entry.role || 'user',
        avatar: entry.avatar || '',
        description: entry.description || '',
        must_change_nick: false,
        token: 'test_token_' + makeTestId(entry)
      };
      localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    } catch (e) {}
    return safe;
  }

  function clearStaleTestSession() {
    if (unlocked()) return;
    try {
      var s = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
      if (s && s.token && String(s.token).indexOf('test_token_') === 0) {
        localStorage.removeItem(SESSION_KEY);
      }
      sessionStorage.removeItem(USER_KEY);
    } catch (e) {}
  }

  function lockAndRedirect() {
    clearStaleTestSession();
    if (isLocal()) return;
    if (isCodePage()) return;
    if (unlocked()) return;
    try { sessionStorage.setItem('stflood_return_to', location.href); } catch (e) {}
    var target = inHtmlDir() ? 'code.html' : 'html/code.html';
    try {
      var base = location.pathname.replace(/[^\/]*$/, '');
      target = inHtmlDir() ? (base + 'code.html') : (base + 'html/code.html');
    } catch (e) {}
    try {
      document.documentElement.style.background = '#000';
      document.documentElement.style.visibility = 'hidden';
    } catch (e) {}
    location.replace(target);
  }

  function getSupabase() {
    if (window.__stfloodGateSb) return window.__stfloodGateSb;
    if (!window.supabase || !window.SUPABASE_URL || !window.SUPABASE_ANON_KEY) return null;
    window.__stfloodGateSb = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY);
    return window.__stfloodGateSb;
  }

  async function redeemInvite(value) {
    var code = String(value || '').trim();
    if (!code) return { error: 'Введите код' };

    var sb = getSupabase();
    if (sb) {
      try {
        var res = await sb.rpc('redeem_test_invite', { p_code: code });
        if (res.error) {
          // Если функция ещё не создана в SQL — пробуем локальный список
          var msg = String(res.error.message || '').toLowerCase();
          if (msg.indexOf('redeem_test_invite') !== -1 || msg.indexOf('function') !== -1) {
            var local = findByCode(code);
            if (local) return local;
          }
          return { error: 'Ошибка проверки кода' };
        }
        var data = res.data;
        if (data && data.error) {
          // Если в БД кода нет, но он есть в локальном запасном списке — пускаем
          var localFallback = findByCode(code);
          if (localFallback) return localFallback;
          return { error: data.error };
        }
        if (data && data.ok) return data;
      } catch (e) {
        // сеть/клиент недоступны — fallback на локальный список
      }
    }

    var localEntry = findByCode(code);
    if (localEntry) return localEntry;
    return { error: 'Неверный код' };
  }

  window.STFLOOD_GATE = {
    ACCESS_KEY: ACCESS_KEY,
    USER_KEY: USER_KEY,
    CODES: CODES,
    isLocal: isLocal,
    unlocked: unlocked,
    getSavedUser: getSavedUser,
    checkCode: function (value) { return findByCode(value); },
    redeemInvite: redeemInvite,
    unlock: function (entry) { return saveUser(entry || { name: '', role: '', roleTitle: '' }); },
    goNext: function () {
      var back = inHtmlDir() ? '../index.html' : 'index.html';
      try {
        var saved = sessionStorage.getItem('stflood_return_to');
        if (saved) {
          var u = new URL(saved, location.href);
          if (u.origin === location.origin) {
            // if saved points to code page, fall back to index
            if (/code\.html(\?|#|$)/i.test(u.pathname)) back = inHtmlDir() ? '../index.html' : 'index.html';
            else back = saved;
          }
        }
      } catch (e) {}
      location.replace(back);
    }
  };

  lockAndRedirect();
})();



