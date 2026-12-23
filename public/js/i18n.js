(function () {
  var BANGLA_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

  function readPayload() {
    try {
      var el = document.getElementById('rizex-i18n-json');
      if (el && el.textContent) {
        return JSON.parse(el.textContent);
      }
    } catch (e) {}
    return {};
  }

  var payload = readPayload();
  var activeLang = payload.lang || document.documentElement.getAttribute('lang') || 'bn';
  if (activeLang !== 'en' && activeLang !== 'bn') activeLang = 'bn';

  window.__I18N__ = payload;
  window.__LANG__ = activeLang;

  try {
    localStorage.setItem('rizex_locale', activeLang);
    localStorage.setItem('rizex_lang', activeLang);
  } catch (e) {}

  window.t = function (key, fallback) {
    if (!key) return fallback || '';
    var parts = String(key).split('.');
    var cur = window.__I18N__ || {};
    for (var i = 0; i < parts.length; i++) {
      if (cur && typeof cur === 'object' && parts[i] in cur) {
        cur = cur[parts[i]];
      } else {
        cur = null;
        break;
      }
    }
    if (typeof cur === 'string') return cur;
    return fallback !== undefined ? fallback : key;
  };

  window.formatLocalDigits = function (input) {
    if (input === null || input === undefined) return '';
    var str = String(input);
    if (window.__LANG__ !== 'bn') return str;
    return str.replace(/[0-9]/g, function (d) {
      return BANGLA_DIGITS[parseInt(d, 10)];
    });
  };

  window.formatLocalDate = function (dateInput, opts) {
    if (!dateInput) return '-';
    var d = new Date(dateInput);
    if (isNaN(d.getTime())) return '-';
    var locale = window.__LANG__ === 'bn' ? 'bn-BD' : 'en-US';
    var options = opts || { year: 'numeric', month: 'short', day: 'numeric' };
    return d.toLocaleDateString(locale, options);
  };

  window.switchRizexLanguage = function (lang) {
    var target = lang === 'en' ? 'en' : 'bn';
    try {
      localStorage.setItem('rizex_locale', target);
      localStorage.setItem('rizex_lang', target);
    } catch (e) {}
    fetch('/api/language', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ lang: target }),
    })
      .then(function () {
        var url = new URL(window.location.href);
        url.searchParams.set('lang', target);
        window.location.href = url.toString();
      })
      .catch(function () {
        var url = new URL(window.location.href);
        url.searchParams.set('lang', target);
        window.location.href = url.toString();
      });
  };

  document.addEventListener('click', function (e) {
    var btn = e.target && e.target.closest ? e.target.closest('[data-lang-switch]') : null;
    if (!btn) return;
    e.preventDefault();
    var target = btn.getAttribute('data-lang-switch');
    window.switchRizexLanguage(target);
  });
})();
