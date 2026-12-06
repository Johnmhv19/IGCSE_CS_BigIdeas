/* ============================================================================
   Supabase client + auth helpers.
   Loaded as a plain script; uses the Supabase JS SDK from the CDN.
   ============================================================================ */
(function () {
  var cfg = window.APP_CONFIG || {};
  var ready = false;

  function isConfigured() {
    return !!(cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY);
  }

  // The SDK is loaded from the CDN. If it fails to load (offline classroom
  // use), we fall back to local-only mode so the lesson still works.
  var client = null;

  function getClient() {
    if (!isConfigured()) return null;
    if (client) return client;
    if (window.supabase && window.supabase.createClient) {
      client = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY, {
        auth: { persistSession: true, autoRefreshToken: true }
      });
    }
    return client;
  }

  /* ---------- session helpers ---------- */
  var currentUser = null;
  var currentProfile = null;

  function onAuthChange(cb) {
    var c = getClient();
    if (!c) { cb(null, null); return; }
    c.auth.onAuthStateChange(function (event, session) {
      if (event === 'SIGNED_OUT' || !session) {
        currentUser = null;
        currentProfile = null;
        cb(null, null);
      } else {
        currentUser = session.user;
        loadProfile(session.user.id).then(function (p) {
          currentProfile = p;
          cb(session.user, p);
        });
      }
    });
  }

  function loadProfile(userId) {
    var c = getClient();
    if (!c) return Promise.resolve(null);
    return c.from('profiles').select('*').eq('id', userId).maybeSingle()
      .then(function (r) { return r.data || null; })
      .catch(function () { return null; });
  }

  /* ---------- auth actions ---------- */
  /* Supabase validates the email address even when no mail is actually sent,
     and it rejects some reserved-looking domains. The synthetic domain below
     is a normal, publicly-resolvable shape so it always passes that check.
     It can be overridden in config.js with EMAIL_DOMAIN. */
  function emailDomain() {
    return (cfg.EMAIL_DOMAIN || 'students.igcse.test').replace(/^@/, '');
  }

  function syntheticEmail(username) {
    return username.trim().toLowerCase() + '@' + emailDomain();
  }

  function signUp(username, password, displayName, role) {
    var c = getClient();
    if (!c) return Promise.reject(new Error('Supabase not configured'));
    return c.auth.signUp({
      email: syntheticEmail(username),
      password: password,
      options: { data: { username: username.trim(), display_name: displayName || username.trim(), role: role || 'student' } }
    });
  }

  function signIn(username, password) {
    var c = getClient();
    if (!c) return Promise.reject(new Error('Supabase not configured'));
    return c.auth.signInWithPassword({
      email: syntheticEmail(username),
      password: password
    });
  }

  function signOut() {
    var c = getClient();
    if (!c) return Promise.resolve();
    return c.auth.signOut();
  }

  /* ---------- data access ---------- */
  function saveAnswer(row) {
    var c = getClient();
    if (!c || !currentUser) return Promise.resolve(null);
    var payload = Object.assign({ student_id: currentUser.id }, row);
    return c.from('answers').insert(payload).then(function (r) { return r.data; });
  }

  function saveProgress(row) {
    var c = getClient();
    if (!c || !currentUser) return Promise.resolve(null);
    var payload = Object.assign({ student_id: currentUser.id }, row);
    return c.from('progress').upsert(payload, {
      onConflict: 'student_id,topic,section'
    }).then(function (r) { return r.data; });
  }

  function logActivity(row) {
    var c = getClient();
    if (!c || !currentUser) return Promise.resolve(null);
    var payload = Object.assign({ student_id: currentUser.id }, row);
    return c.from('activity_log').insert(payload).then(function (r) { return r.data; });
  }

  function fetchProgress() {
    var c = getClient();
    if (!c || !currentUser) return Promise.resolve([]);
    return c.from('progress').select('*').eq('student_id', currentUser.id).eq('topic', 'topic-5')
      .then(function (r) { return r.data || []; });
  }

  function fetchAnswers() {
    var c = getClient();
    if (!c || !currentUser) return Promise.resolve([]);
    return c.from('answers').select('*').eq('student_id', currentUser.id).eq('topic', 'topic-5')
      .order('created_at', { ascending: false }).then(function (r) { return r.data || []; });
  }

  /* ---------- teacher: class links ---------- */
  function inviteStudent(teacherId, studentUsername) {
    var c = getClient();
    if (!c) return Promise.reject(new Error('Supabase not configured'));
    return c.from('profiles').select('id,username,display_name').eq('username', studentUsername.trim()).maybeSingle()
      .then(function (r) {
        if (!r.data) throw new Error('No account found with username "' + studentUsername + '"');
        var studentId = r.data.id;
        return c.from('class_links').upsert({
          teacher_id: teacherId,
          student_id: studentId,
          status: 'pending',
          created_by: teacherId
        }, { onConflict: 'teacher_id,student_id' })
        .then(function () {
          return c.from('notifications').insert({
            user_id: studentId,
            kind: 'invite',
            title: 'A teacher wants to add you',
            body: 'Accept to share your Topic 5 progress with them.',
            link: '#/invites'
          });
        })
        .then(function () { return studentId; });
      });
  }

  function respondToLink(linkId, accept) {
    var c = getClient();
    if (!c || !currentUser) return Promise.resolve(null);
    // Read the link first so we know who to notify, then update it.
    return c.from('class_links').select('*').eq('id', linkId).eq('student_id', currentUser.id)
      .maybeSingle()
      .then(function (row) {
        if (!row || !row.data) return null;
        var teacherId = row.data.teacher_id;
        return c.from('class_links').update({
          id: linkId,
          status: accept ? 'accepted' : 'declined',
          responded_at: new Date().toISOString()
        }).eq('id', linkId).eq('student_id', currentUser.id)
          .then(function () {
            if (!teacherId) return null;
            return c.from('notifications').insert({
              user_id: teacherId,
              kind: accept ? 'invite_accepted' : 'invite_declined',
              title: accept ? 'A student accepted your invite' : 'A student declined your invite',
              body: 'Check your Students page for their progress.',
              link: '#/students'
            });
          });
      });
  }

  function fetchLinks() {
    var c = getClient();
    if (!c || !currentUser) return Promise.resolve({ teacher: [], student: [] });
    return Promise.all([
      c.from('class_links').select('*, student:student_id(username,display_name), teacher:teacher_id(username,display_name)')
        .eq('teacher_id', currentUser.id).then(function (r) { return r.data || []; }),
      c.from('class_links').select('*, student:student_id(username,display_name), teacher:teacher_id(username,display_name)')
        .eq('student_id', currentUser.id).then(function (r) { return r.data || []; })
    ]).then(function (res) { return { teacher: res[0], student: res[1] }; });
  }

  /* ---------- teacher: roster ---------- */
  function fetchRoster() {
    var c = getClient();
    if (!c || !currentUser) return Promise.resolve([]);
    return c.from('teacher_roster').select('*').then(function (r) { return r.data || []; });
  }

  function fetchStudentDetail(studentId) {
    var c = getClient();
    if (!c || !currentUser) return Promise.resolve(null);
    return Promise.all([
      c.from('progress').select('*').eq('student_id', studentId).eq('topic', 'topic-5').then(function (r) { return r.data || []; }),
      c.from('answers').select('*').eq('student_id', studentId).eq('topic', 'topic-5')
        .order('created_at', { ascending: false }).then(function (r) { return r.data || []; }),
      c.from('activity_log').select('*').eq('student_id', studentId)
        .order('created_at', { ascending: false }).limit(50).then(function (r) { return r.data || []; })
    ]).then(function (res) {
      return { progress: res[0], answers: res[1], activity: res[2] };
    });
  }

  /* ---------- notifications ---------- */
  function fetchNotifications() {
    var c = getClient();
    if (!c || !currentUser) return Promise.resolve([]);
    return c.from('notifications').select('*').eq('user_id', currentUser.id)
      .order('created_at', { ascending: false }).limit(50).then(function (r) { return r.data || []; });
  }

  function markNotificationsRead(ids) {
    var c = getClient();
    if (!c || !currentUser) return Promise.resolve(null);
    var q = c.from('notifications').update({ read: true }).eq('user_id', currentUser.id);
    if (ids && ids.length) q = q.in('id', ids);
    return q;
  }

  window.Supa = {
    isConfigured: isConfigured,
    getClient: getClient,
    onAuthChange: onAuthChange,
    loadProfile: loadProfile,
    signUp: signUp,
    signIn: signIn,
    signOut: signOut,
    saveAnswer: saveAnswer,
    saveProgress: saveProgress,
    logActivity: logActivity,
    fetchProgress: fetchProgress,
    fetchAnswers: fetchAnswers,
    inviteStudent: inviteStudent,
    respondToLink: respondToLink,
    fetchLinks: fetchLinks,
    fetchRoster: fetchRoster,
    fetchStudentDetail: fetchStudentDetail,
    fetchNotifications: fetchNotifications,
    markNotificationsRead: markNotificationsRead,
    get currentUser() { return currentUser; },
    get currentProfile() { return currentProfile; }
  };
})();
