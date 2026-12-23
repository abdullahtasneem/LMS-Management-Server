/**
 * RizeX EMS — Zero-Dependency Vanilla JS Sidebar Accordion, Filter, Scroll & Mobile Drawer
 * Served statically from /js/sidebar.js (CSP-safe, independent of Alpine.js / CDN plugins).
 */
(function () {
  function normalizePath(raw) {
    var p = String(raw || '/').split('?')[0].trim();
    if (p.length > 1 && p.endsWith('/')) p = p.slice(0, -1);
    return p || '/';
  }

  function initSidebar() {
    var currentPath = normalizePath(window.location.pathname);

    // 1. Setup each sidebar instance (desktop + mobile)
    var sidebars = document.querySelectorAll('[data-sidebar-root]');
    sidebars.forEach(function (root) {
      var instanceId = root.getAttribute('data-sidebar-root') || 'desktop';
      var nav = root.querySelector('[data-sidebar-nav]');
      var filterInput = root.querySelector('[data-sidebar-filter]');
      if (!nav) return;

      var scrollKey = 'rizex_sidebar_scroll_' + instanceId;

      // Auto-open parent group if current URL matches any child link (ignoring query & trailing slash)
      var allLinks = Array.from(nav.querySelectorAll('a[href]'));
      var matchedGroup = null;
      allLinks.forEach(function (link) {
        var linkPath = normalizePath(link.getAttribute('href'));
        var isExact = link.getAttribute('data-exact') === 'true';
        var matched = isExact
          ? currentPath === linkPath
          : (linkPath !== '/' && (currentPath === linkPath || currentPath.startsWith(linkPath + '/')));
        if (matched) {
          var submenu = link.closest('.rizex-submenu');
          if (submenu) matchedGroup = submenu;
        }
      });

      if (matchedGroup && !matchedGroup.classList.contains('is-open')) {
        matchedGroup.classList.add('is-open');
        var ownerBtn = root.querySelector('[aria-controls="' + matchedGroup.id + '"]');
        if (ownerBtn) {
          ownerBtn.setAttribute('aria-expanded', 'true');
          var chev = ownerBtn.querySelector('[data-chevron]');
          if (chev) chev.classList.add('rotate-180');
        }
      }

      // Restore scroll & ensure active item is visible
      try {
        var saved = sessionStorage.getItem(scrollKey);
        if (saved !== null) {
          nav.scrollTop = parseInt(saved, 10) || 0;
        }
        var activeEl = nav.querySelector('[data-active-nav="true"]');
        if (activeEl) {
          var navRect = nav.getBoundingClientRect();
          var elRect = activeEl.getBoundingClientRect();
          if (navRect.height > 0 && (elRect.bottom > navRect.bottom || elRect.top < navRect.top)) {
            activeEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
          }
        }
      } catch (_) {}

      // Save scroll position
      var scrollTimer = null;
      nav.addEventListener('scroll', function () {
        clearTimeout(scrollTimer);
        scrollTimer = setTimeout(function () {
          try { sessionStorage.setItem(scrollKey, String(nav.scrollTop)); } catch (_) {}
        }, 50);
      }, { passive: true });

      // Delegated click listener for accordion parent toggles & link scroll save
      nav.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-submenu-toggle]');
        if (btn) {
          e.preventDefault();
          var targetId = btn.getAttribute('aria-controls');
          var panel = targetId ? document.getElementById(targetId) : null;
          if (!panel) return;

          var willOpen = !panel.classList.contains('is-open');

          // Single-open accordion: close sibling panels in this sidebar
          var siblingPanels = root.querySelectorAll('.rizex-submenu.is-open');
          siblingPanels.forEach(function (sib) {
            if (sib !== panel) {
              sib.classList.remove('is-open');
              var sibBtn = root.querySelector('[aria-controls="' + sib.id + '"]');
              if (sibBtn) {
                sibBtn.setAttribute('aria-expanded', 'false');
                var sibChev = sibBtn.querySelector('[data-chevron]');
                if (sibChev) sibChev.classList.remove('rotate-180');
              }
            }
          });

          panel.classList.toggle('is-open', willOpen);
          btn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
          var chev = btn.querySelector('[data-chevron]');
          if (chev) chev.classList.toggle('rotate-180', willOpen);
          return;
        }

        var link = e.target.closest('a[href]');
        if (link) {
          try { sessionStorage.setItem(scrollKey, String(nav.scrollTop)); } catch (_) {}
          if (instanceId === 'mobile') closeMobileDrawer();
        }
      });

      // Live menu search filter
      if (filterInput) {
        filterInput.addEventListener('input', function () {
          var q = String(filterInput.value || '').trim().toLowerCase();
          var groups = root.querySelectorAll('[data-nav-group]');
          var topLinks = root.querySelectorAll('[data-nav-top-link]');

          topLinks.forEach(function (a) {
            var text = (a.textContent || '').toLowerCase();
            a.style.display = (!q || text.includes(q)) ? '' : 'none';
          });

          groups.forEach(function (grp) {
            var panel = grp.querySelector('.rizex-submenu');
            var btn = grp.querySelector('[data-submenu-toggle]');
            var items = Array.from(grp.querySelectorAll('li'));
            if (!q) {
              grp.style.display = '';
              items.forEach(function (li) { li.style.display = ''; });
              if (panel && btn) {
                var expanded = btn.getAttribute('aria-expanded') === 'true';
                panel.classList.toggle('is-open', expanded);
              }
              return;
            }
            var anyMatch = false;
            var groupText = (btn ? btn.textContent : '').toLowerCase();
            items.forEach(function (li) {
              var liText = (li.textContent || '').toLowerCase();
              var hit = liText.includes(q) || groupText.includes(q);
              li.style.display = hit ? '' : 'none';
              if (hit) anyMatch = true;
            });
            grp.style.display = anyMatch ? '' : 'none';
            if (panel) panel.classList.toggle('is-open', anyMatch);
          });
        });
      }
    });

    // 2. Mobile drawer controls (zero Alpine dependency)
    var mobileDrawer = document.getElementById('rizexMobileDrawer');
    var mobileBackdrop = document.getElementById('rizexMobileBackdrop');

    function openMobileDrawer() {
      if (mobileDrawer) mobileDrawer.classList.remove('-translate-x-full');
      if (mobileBackdrop) mobileBackdrop.classList.remove('hidden');
    }
    function closeMobileDrawer() {
      if (mobileDrawer) mobileDrawer.classList.add('-translate-x-full');
      if (mobileBackdrop) mobileBackdrop.classList.add('hidden');
    }

    document.addEventListener('click', function (e) {
      if (e.target.closest('[data-mobile-drawer-open]')) {
        e.preventDefault();
        openMobileDrawer();
      } else if (e.target.closest('[data-mobile-drawer-close]') || e.target === mobileBackdrop) {
        closeMobileDrawer();
      }
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeMobileDrawer();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initSidebar);
  } else {
    initSidebar();
  }
})();
