/* ============================================================================
   Router.

   The lesson already uses location.hash for its sections (s0..s13) and it
   calls history.replaceState, so we cannot simply intercept hashchange.
   Instead we watch for the '#/' prefix and swap the lesson out for a
   dashboard view when it appears.
   ============================================================================ */
(function () {
  var $ = function (s, r) { return (r || document).querySelector(s); };

  var LESSON_IDS = ['s0','s1','s2','s3','s4','s5','s6','s7','s8','s9','s10','s11','s12','s13'];
  var appHost = null;
  var lessonHost = null;
  var inDashboard = false;
  var currentRoute = '';

  function isDashboardRoute() {
    return /^#\/(me|teacher|invites)/.test(location.hash || '');
  }

  function route() {
    if (isDashboardRoute()) {
      showDashboard();
    } else {
      showLesson();
    }
  }

  function showLesson() {
    if (!inDashboard) return;
    inDashboard = false;
    currentRoute = '';
    if (appHost) appHost.hidden = true;
    var shell = appHost && appHost._shell;
    if (shell) shell.hidden = false;
    else if (lessonHost) lessonHost.hidden = false;
    document.body.classList.remove('dashmode');
    document.title = 'IGCSE CS 0478 — Topic 5: The Internet and its Uses | Interactive Lesson';
  }

  function showDashboard() {
    if (!inDashboard) {
      inDashboard = true;
      var shell = appHost && appHost._shell;
      if (shell) shell.hidden = true;
      else if (lessonHost) lessonHost.hidden = true;
      if (appHost) appHost.hidden = false;
      document.body.classList.add('dashmode');
    }
    var h = (location.hash || '').replace('#/', '');
    var view = h.split('?')[0] || 'me';
    if (view === 'teacher' && Supa.currentProfile && Supa.currentProfile.role !== 'teacher') {
      view = 'me';
    }
    if (view === 'me' && Supa.currentProfile && Supa.currentProfile.role === 'teacher') {
      view = 'teacher';
    }
    document.title = (view === 'teacher' ? 'Teacher dashboard' : 'My progress') + ' — IGCSE CS Big Ideas';
    // Only re-mount when the route actually changed. Re-mounting on every poll
    // would reset the teacher dashboard's active tab mid-interaction.
    if (appHost && currentRoute !== view) {
      currentRoute = view;
      MavisDash.mount(appHost);
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  window.addEventListener('DOMContentLoaded', function () {
    // The lesson lives in .wrap > .shell > (nav.rail + main#main).
    // The dashboard replaces .shell entirely so the rail does not linger
    // beside it and the dashboard gets the full page width.
    var shell = document.querySelector('.shell');
    appHost = document.createElement('div');
    appHost.id = 'appHost';
    appHost.hidden = true;
    if (shell && shell.parentNode) {
      shell.parentNode.insertBefore(appHost, shell);
      appHost._shell = shell;
    } else {
      document.body.appendChild(appHost);
    }

    lessonHost = document.getElementById('main');

    // the lesson replaces the hash with replaceState, so poll for route changes
    setInterval(route, 250);
    route();

    window.addEventListener('mavis:auth', function () { route(); });
  });

  window.MavisRouter = { route: route, go: function (path) { location.hash = '#/' + path; } };
})();
