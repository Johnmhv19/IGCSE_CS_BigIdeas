/* ============================================================================
   Auth UI: sign in / sign up, role pick, account panel, notifications bell.
   ============================================================================ */
(function () {
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.from((r || document).querySelectorAll(s)); };

  function el(tag, cls, txt) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt !== undefined) e.textContent = txt;
    return e;
  }

  /* ---------------------------------------------------------------------
     The gate: shown before the lesson when the user is not signed in.
     --------------------------------------------------------------------- */
  function buildGate() {
    var wrap = el('div', 'gate');
    wrap.id = 'gate';
    var box = el('div', 'gatebox');

    var tabs = el('div', 'gatetabs');
    var tSignIn = el('button', 'gatetab on', 'Sign in');
    var tSignUp = el('button', 'gatetab', 'Create account');
    tabs.appendChild(tSignIn); tabs.appendChild(tSignUp);

    var form = el('div', 'gateform');
    var msg = el('div', 'gatemessage');

    function setMode(mode) {
      tSignIn.classList.toggle('on', mode === 'in');
      tSignUp.classList.toggle('on', mode === 'up');
      form.innerHTML = '';
      msg.textContent = '';
      msg.className = 'gatemessage';

      var f = el('div', 'gatefields');

      var u = el('input', 'ginput'); u.type = 'text'; u.placeholder = 'Username'; u.autocomplete = 'username';
      u.id = 'g_username';
      f.appendChild(labelled('Username', u));

      var p = el('input', 'ginput'); p.type = 'password'; p.placeholder = 'Password'; p.autocomplete = 'current-password';
      p.id = 'g_password';
      f.appendChild(labelled('Password', p));

      var roleRow = null;
      if (mode === 'up') {
        p.autocomplete = 'new-password';
        p.placeholder = 'Password (6+ characters)';

        var dn = el('input', 'ginput'); dn.type = 'text'; dn.placeholder = 'Display name (optional)';
        dn.id = 'g_display';
        f.appendChild(labelled('Display name', dn));

        roleRow = el('div', 'rolerow');
        roleRow.innerHTML =
          '<span class="rolelabel">I am a</span>' +
          '<label class="roleopt"><input type="radio" name="g_role" value="student" checked><span>Student</span></label>' +
          '<label class="roleopt"><input type="radio" name="g_role" value="teacher"><span>Teacher</span></label>';
        f.appendChild(roleRow);

        var note = el('div', 'gatenote');
        note.textContent = 'Students are added to a class by their teacher using a username. '
          + 'Create your account first, then give your teacher the username to add.';
        f.appendChild(note);
      }

      var go = el('button', 'btn gwide', mode === 'in' ? 'Sign in' : 'Create account');
      go.type = 'button';
      go.addEventListener('click', function () { submit(mode); });

      f.appendChild(go);
      form.appendChild(f);
      form.appendChild(msg);

      var skip = el('button', 'gateskip', 'Continue without an account (progress will not be saved)');
      skip.type = 'button';
      skip.addEventListener('click', function () {
        wrap.classList.add('hidden');
        document.body.classList.remove('gated');
      });
      form.appendChild(skip);

      setTimeout(function () { u.focus(); }, 60);
    }

    function labelled(text, input) {
      var w = el('label', 'glabel');
      w.appendChild(el('span', 'glabelspan', text));
      w.appendChild(input);
      return w;
    }

    function submit(mode) {
      var username = $('#g_username').value.trim();
      var password = $('#g_password').value;
      var display = mode === 'up' ? $('#g_display').value.trim() : '';
      var role = mode === 'up' ? ($('input[name="g_role"]:checked') || {}).value : 'student';

      if (!username) { say('Please enter a username.', true); return; }
      if (!password) { say('Please enter a password.', true); return; }
      if (mode === 'up' && password.length < 6) { say('Password must be at least 6 characters.', true); return; }
      if (!Supa.isConfigured()) {
        say('Accounts are not set up yet on this site. You can still continue without an account.', true);
        return;
      }

      say(mode === 'in' ? 'Signing in...' : 'Creating account...', false);
      var p = mode === 'in' ? Supa.signIn(username, password) : Supa.signUp(username, password, display, role);
      p.then(function (res) {
        if (res && res.error) { say(res.error.message, true); return; }
        var d = res && res.data;
        if (d && d.session && d.session.access_token) {
          // Establish the session explicitly. Relying only on
          // onAuthStateChange can leave the user stuck at the gate if the
          // SDK does not emit that event.
          return Supa.getClient().auth.setSession({
            access_token: d.session.access_token,
            refresh_token: d.session.refresh_token
          }).then(function () {
            return Supa.getClient().auth.getUser();
          }).then(function (u) {
            if (u && u.data && u.data.user) return Supa.loadProfile(u.data.user.id);
            return null;
          }).then(function () {
            window.dispatchEvent(new CustomEvent('mavis:auth'));
          });
        }
        if (mode === 'up') say('Account created. Please sign in.', false);
        window.dispatchEvent(new CustomEvent('auth:changed'));
      }).catch(function (e) {
        var m = (e && e.message) ? e.message : 'Something went wrong.';
        var raw = (e && (e.error_description || (e.error && e.error.message) || e.msg)) || '';
        var combined = m + ' ' + raw;
        if (/Invalid login credentials/i.test(combined)) m = 'That username or password is not right.';
        else if (/User already registered/i.test(combined)) m = 'That username is already taken. Try signing in instead.';
        else if (/duplicate key/i.test(combined)) m = 'That username is already taken. Try signing in instead.';
        else if (/rate limit|too many/i.test(combined)) m = 'Too many attempts just now. Wait a minute and try again.';
        else if (/email.*invalid|invalid.*email/i.test(combined)) m = 'That username could not be used. Try a different one.';
        else if (/not confirmed/i.test(combined)) m = 'This account still needs its email link confirmed. Ask your teacher to check the site setup.';
        say(m, true);
      });
    }

    function say(text, isErr) {
      msg.textContent = text;
      msg.className = 'gatemessage' + (isErr ? ' err' : '');
    }

    tSignIn.addEventListener('click', function () { setMode('in'); });
    tSignUp.addEventListener('click', function () { setMode('up'); });
    setMode('in');

    box.appendChild(tabs);
    box.appendChild(form);
    wrap.appendChild(box);
    return wrap;
  }

  /* ---------------------------------------------------------------------
     Top bar: account chip + notifications bell
     --------------------------------------------------------------------- */
  function buildTopbarControls() {
    var bar = $('#topControls');
    if (!bar) {
      // insert next to the header buttons if the lesson markup changed
      var spacer = document.querySelector('.top-spacer');
      if (!spacer) return;
      bar = document.createElement('div');
      bar.id = 'topControls';
      bar.style.cssText = 'display:flex;align-items:center;gap:8px';
      spacer.parentNode.insertBefore(bar, spacer.nextSibling);
    }

    var bell = el('button', 'iconbtn');
    bell.id = 'bellBtn';
    bell.title = 'Notifications';
    bell.setAttribute('aria-label', 'Notifications');
    bell.innerHTML =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></svg>' +
      '<span class="bellbadge" id="bellBadge" hidden>0</span>';
    bell.addEventListener('click', toggleNotifPanel);
    bar.appendChild(bell);

    var acct = el('button', 'acctchip');
    acct.id = 'acctChip';
    acct.innerHTML = '<span class="avatar" id="acctAvatar">?</span><span id="acctName">Account</span>';
    acct.addEventListener('click', toggleAccountPanel);
    bar.appendChild(acct);

    var dash = el('button', 'tbtn');
    dash.id = 'dashBtn';
    dash.title = 'Progress';
    dash.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/></svg><span id="dashLabel">Progress</span>';
    dash.addEventListener('click', function () {
      var prof = Supa.currentProfile;
      location.hash = (prof && prof.role === 'teacher') ? '#/teacher' : '#/me';
    });
    bar.appendChild(dash);

    var notif = el('div', 'notifpanel');
    notif.id = 'notifPanel';
    notif.innerHTML = '<div class="paneltitle">Notifications <button class="linkbtn" id="notifReadAll">Mark all read</button></div><div id="notifList"></div>';
    document.body.appendChild(notif);

    var acctpanel = el('div', 'acctpanel');
    acctpanel.id = 'acctPanel';
    document.body.appendChild(acctpanel);

    document.addEventListener('click', function (e) {
      if (!e.target.closest('#notifPanel') && !e.target.closest('#bellBtn')) notif.classList.remove('open');
      if (!e.target.closest('#acctPanel') && !e.target.closest('#acctChip')) acctpanel.classList.remove('open');
    });

    $('#notifReadAll').addEventListener('click', function () {
      Supa.markNotificationsRead([]).then(function () { loadNotifications(); });
    });
  }

  function toggleNotifPanel() {
    var p = $('#notifPanel');
    var was = p.classList.contains('open');
    p.classList.toggle('open');
    if (!was) { loadNotifications(); Supa.markNotificationsRead([]); loadNotifications(); }
  }

  function toggleAccountPanel() {
    var p = $('#acctPanel');
    var was = p.classList.contains('open');
    p.classList.toggle('open');
    if (!was) renderAccountPanel();
  }

  function renderAccountPanel() {
    var p = $('#acctPanel');
    var prof = Supa.currentProfile;
    var u = Supa.currentUser;
    p.innerHTML = '';

    if (!u) {
      p.appendChild(el('div', 'paneltitle', 'Not signed in'));
      var msg = el('div', 'panelrow', 'Sign in to save your progress.');
      p.appendChild(msg);
      var btn = el('button', 'btn gwide', 'Sign in');
      btn.addEventListener('click', function () {
        p.classList.remove('open');
        document.body.classList.add('gated');
        var g = $('#gate');
        if (g) g.classList.remove('hidden');
      });
      p.appendChild(btn);
      return;
    }

    p.appendChild(el('div', 'paneltitle', 'Signed in'));
    var who = el('div', 'panelrow');
    who.innerHTML = '<b>' + esc(prof.display_name || prof.username) + '</b><br>' +
      '<span class="mini">@' + esc(prof.username) + ' · ' + (prof.role === 'teacher' ? 'Teacher' : 'Student') + '</span>';
    p.appendChild(who);

    var links = el('div', 'panelrow');
    links.innerHTML = '<span class="mini">' +
      (prof.role === 'teacher' ? 'Open <b>Teacher dashboard</b> to see your students.' : 'Open <b>My progress</b> to see what you have done.') +
      '</span>';
    p.appendChild(links);

    var nav = el('button', 'btn gwide');
    nav.textContent = prof.role === 'teacher' ? 'Teacher dashboard' : 'My progress';
    nav.addEventListener('click', function () { p.classList.remove('open'); location.hash = prof.role === 'teacher' ? '#/teacher' : '#/me'; });
    p.appendChild(nav);

    var out = el('button', 'btn ghost gwide', 'Sign out');
    out.addEventListener('click', function () {
      Supa.signOut().then(function () {
        window.dispatchEvent(new CustomEvent('auth:changed'));
        location.hash = '';
      });
    });
    p.appendChild(out);
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* ---------------------------------------------------------------------
     Notifications
     --------------------------------------------------------------------- */
  function loadNotifications() {
    if (!Supa.currentUser) return;
    Supa.fetchNotifications().then(function (list) {
      var badge = $('#bellBadge');
      var box = $('#notifList');
      if (!badge || !box) return;
      var unread = list.filter(function (n) { return !n.read; });
      badge.textContent = unread.length;
      badge.hidden = unread.length === 0;

      box.innerHTML = '';
      if (!list.length) {
        box.appendChild(el('div', 'emptymini', 'No notifications yet.'));
        return;
      }
      list.forEach(function (n) {
        var item = el('div', 'notifitem' + (n.read ? '' : ' unread'));
        item.innerHTML =
          '<div class="notiftitle">' + esc(n.title) + '</div>' +
          (n.body ? '<div class="notifbody">' + esc(n.body) + '</div>' : '') +
          '<div class="mini">' + timeAgo(n.created_at) + '</div>';
        if (n.link) {
          item.classList.add('clickable');
          item.addEventListener('click', function () {
            location.hash = n.link;
            $('#notifPanel').classList.remove('open');
          });
        }
        box.appendChild(item);
      });
    });
  }

  function timeAgo(ts) {
    if (!ts) return '';
    var diff = Date.now() - new Date(ts).getTime();
    var m = Math.floor(diff / 60000);
    if (m < 1) return 'just now';
    if (m < 60) return m + ' min ago';
    var h = Math.floor(m / 60);
    if (h < 24) return h + ' hour' + (h === 1 ? '' : 's') + ' ago';
    var d = Math.floor(h / 24);
    if (d < 30) return d + ' day' + (d === 1 ? '' : 's') + ' ago';
    return new Date(ts).toLocaleDateString();
  }

  /* ---------------------------------------------------------------------
     Wire up
     --------------------------------------------------------------------- */
  function refreshChrome() {
    var u = Supa.currentUser;
    var prof = Supa.currentProfile;
    var nameEl = $('#acctName');
    var avEl = $('#acctAvatar');
    if (nameEl) nameEl.textContent = prof ? (prof.display_name || prof.username) : 'Account';
    var dashLabel = $('#dashLabel');
    if (dashLabel) dashLabel.textContent = prof && prof.role === 'teacher' ? 'Students' : 'Progress';
    if (avEl) avEl.textContent = prof ? (prof.display_name || prof.username).charAt(0).toUpperCase() : '?';
    if (u) {
      document.body.classList.remove('gated');
      var g = $('#gate');
      if (g) g.classList.add('hidden');
    }
    loadNotifications();
  }

  window.addEventListener('DOMContentLoaded', function () {
    if (!Supa.isConfigured()) {
      // No backend configured: the lesson runs in local-only mode, so there is
      // no account to sign in to and no progress to save. Hide the account
      // controls rather than showing a confusing empty 'Account' chip.
      var tc = document.getElementById('topControls');
      if (tc) tc.style.display = 'none';
      return;
    }

    buildTopbarControls();

    var gate = buildGate();
    document.body.appendChild(gate);
    document.body.classList.add('gated');

    Supa.onAuthChange(function () {
      refreshChrome();
      window.dispatchEvent(new CustomEvent('mavis:auth'));
    });

    // poll for new notifications so a student sees an invite without reloading
    setInterval(function () { if (Supa.currentUser) loadNotifications(); }, 30000);
  });

  window.MavisAuth = {
    loadNotifications: loadNotifications,
    refreshChrome: refreshChrome,
    timeAgo: timeAgo,
    esc: esc,
    el: el
  };
})();
