/* ============================================================================
   Dashboards: student "My progress" and teacher roster + student detail.
   ============================================================================ */
(function () {
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.from((r || document).querySelectorAll(s)); };
  var el = function (t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };

  var SECTIONS = [
    { id: 's0', name: 'Warm-up', kind: 'warmup' },
    { id: 's1', name: 'Internet vs WWW', kind: 'activity' },
    { id: 's2', name: 'Inside a URL', kind: 'activity' },
    { id: 's3', name: 'HTTP vs HTTPS', kind: 'activity' },
    { id: 's4', name: "The browser's jobs", kind: 'activity' },
    { id: 's5', name: 'Press Enter', kind: 'activity' },
    { id: 's6', name: 'Cookies', kind: 'activity' },
    { id: 's7', name: 'Digital currency', kind: 'activity' },
    { id: 's8', name: 'Inside a blockchain', kind: 'activity' },
    { id: 's9', name: 'Track the money', kind: 'activity' },
    { id: 's10', name: 'Tamper test', kind: 'activity' },
    { id: 's11', name: 'Concept check', kind: 'quiz' },
    { id: 's12', name: 'Teach it back', kind: 'plenary' },
    { id: 's13', name: 'Summary sheet', kind: 'reference' }
  ];

  var state = { roster: [], links: {}, detail: null, detailId: null };

  function mount(host) {
    host.innerHTML = '';
    var prof = Supa.currentProfile;
    if (!prof) {
      host.appendChild(el('div', 'dash-empty', 'Sign in to see your progress.'));
      return;
    }
    if (prof.role === 'teacher') renderTeacher(host);
    else renderStudent(host);
  }

  /* ---------------- STUDENT ---------------- */
  function renderStudent(host) {
    var wrap = el('div', 'dash');
    var prof = Supa.currentProfile;

    var head = el('div', 'dashhead');
    head.innerHTML = '<h2>My progress</h2><p class="mini">' + esc(prof.display_name || prof.username) +
      ' · Topic 5: the internet and its uses</p>';
    wrap.appendChild(head);

    var linksBox = el('div', 'dashcard');
    linksBox.id = 'myInvites';
    wrap.appendChild(linksBox);

    var grid = el('div', 'dashgrid');
    var stats = el('div', 'dashcard');
    stats.id = 'myStats';
    grid.appendChild(stats);

    var sections = el('div', 'dashcard');
    sections.id = 'mySections';
    grid.appendChild(sections);
    wrap.appendChild(grid);

    var answers = el('div', 'dashcard');
    answers.id = 'myAnswers';
    wrap.appendChild(answers);

    host.appendChild(wrap);
    refreshStudent();
  }

  function refreshStudent() {
    Promise.all([Supa.fetchProgress(), Supa.fetchAnswers(), Supa.fetchLinks()])
      .then(function (res) {
        renderStats(res[0], res[1]);
        renderSections(res[0], res[1]);
        renderAnswers(res[1]);
        renderInvites(res[2].student || []);
      })
      .catch(function (e) { console.warn(e); });
  }

  function renderStats(progress, answers) {
    var box = $('#myStats');
    if (!box) return;
    var total = SECTIONS.length;
    var done = progress.filter(function (p) { return p.status === 'complete'; }).length;
    var quiz = progress.filter(function (p) { return p.section === 's11'; })[0];
    var quizScore = quiz && quiz.score !== null ? quiz.score : null;
    var quizMax = quiz && quiz.max_score !== null ? quiz.max_score : 12;
    var correct = answers.filter(function (a) { return a.is_correct === true; }).length;
    var totalQ = answers.length;

    box.innerHTML = '<div class="dashcardtitle">At a glance</div>';
    var row = el('div', 'statrow');
    row.innerHTML =
      stat(done + ' / ' + total, 'sections done') +
      stat(quizScore === null ? '—' : quizScore + ' / ' + quizMax, 'concept check') +
      stat(correct + ' / ' + totalQ, 'answers correct');
    box.appendChild(row);

    var pct = Math.round(done / total * 100);
    var bar = el('div', 'pbar');
    bar.innerHTML = '<i style="width:' + pct + '%"></i>';
    box.appendChild(bar);
    box.appendChild(el('div', 'mini', pct + '% of the topic completed'));
  }

  function stat(big, small) {
    return '<div class="stat"><div class="statbig">' + big + '</div><div class="statmini">' + small + '</div></div>';
  }

  function renderSections(progress, answers) {
    var box = $('#mySections');
    if (!box) return;
    box.innerHTML = '<div class="dashcardtitle">Section by section</div>';
    var list = el('div', 'seclist');
    var byId = {};
    progress.forEach(function (p) { byId[p.section] = p; });

    SECTIONS.forEach(function (s) {
      var p = byId[s.id];
      var row = el('div', 'secrow' + (p && p.status === 'complete' ? ' done' : ''));
      var mark = p && p.status === 'complete' ? '✓' : (p ? '•' : '○');
      var sub = '';
      if (p && p.section === 's11' && p.score !== null && p.max_score !== null) {
        sub = 'Scored ' + p.score + ' / ' + p.max_score;
      } else if (p && p.attempts) {
        sub = p.attempts + (p.attempts === 1 ? ' attempt' : ' attempts');
      } else {
        sub = s.kind === 'reference' ? 'Reference' : 'Not started';
      }
      row.innerHTML = '<span class="secmark">' + mark + '</span>' +
        '<span class="secname">' + esc(s.name) + '</span>' +
        '<span class="secsub">' + esc(sub) + '</span>';
      list.appendChild(row);
    });
    box.appendChild(list);
  }

  function renderAnswers(answers) {
    var box = $('#myAnswers');
    if (!box) return;
    box.innerHTML = '<div class="dashcardtitle">Recent answers</div>';
    if (!answers.length) {
      box.appendChild(el('div', 'emptymini', 'No answers saved yet. Work through a section and they will appear here.'));
      return;
    }
    var table = el('table', 'ledger');
    table.innerHTML = '<thead><tr><th>When</th><th>Activity</th><th>Question</th><th>Result</th><th>Answer</th></tr></thead>';
    var tb = el('tbody');
    answers.slice(0, 60).forEach(function (a) {
      var tr = el('tr');
      tr.innerHTML =
        '<td class="mono">' + esc(MavisAuth.timeAgo(a.created_at)) + '</td>' +
        '<td class="mono">' + esc(a.activity) + '</td>' +
        '<td class="mono">' + esc(a.question || '—') + '</td>' +
        '<td>' + (a.is_correct === null ? '<span class="pill">—</span>'
              : a.is_correct ? '<span class="pill g">correct</span>' : '<span class="pill b">wrong</span>') + '</td>' +
        '<td class="mini">' + esc((a.answer_text || '').slice(0, 70)) + '</td>';
      tb.appendChild(tr);
    });
    table.appendChild(tb);
    var wrap = el('div', 'tablewrap');
    wrap.appendChild(table);
    box.appendChild(wrap);
  }

  function renderInvites(links) {
    var box = $('#myInvites');
    if (!box) return;
    box.innerHTML = '<div class="dashcardtitle">Class invitations</div>';
    var pending = links.filter(function (l) { return l.status === 'pending'; });
    var others = links.filter(function (l) { return l.status !== 'pending'; });

    if (!pending.length) {
      box.appendChild(el('div', 'emptymini', 'No pending invitations.'));
    } else {
      pending.forEach(function (l) {
        var t = l.teacher && l.teacher.username ? l.teacher.username : 'a teacher';
        var row = el('div', 'inviterow');
        row.innerHTML = '<div><b>' + esc(t) + '</b> wants to view your Topic 5 progress.</div>';
        var btns = el('div', 'btnrow');
        var yes = el('button', 'btn', 'Accept');
        var no = el('button', 'btn ghost', 'Decline');
        yes.addEventListener('click', function () {
          Supa.respondToLink(l.id, true).then(function () {
            MavisAuth.loadNotifications(); refreshStudent();
          });
        });
        no.addEventListener('click', function () {
          Supa.respondToLink(l.id, false).then(function () {
            MavisAuth.loadNotifications(); refreshStudent();
          });
        });
        btns.appendChild(yes); btns.appendChild(no);
        row.appendChild(btns);
        box.appendChild(row);
      });
    }

    if (others.length) {
      var acc = el('div', 'mini');
      acc.style.marginTop = '10px';
      acc.textContent = 'Accepted teachers: ' + others
        .filter(function (l) { return l.status === 'accepted'; })
        .map(function (l) { return (l.teacher && l.teacher.username) || 'unknown'; }).join(', ') || 'none';
      box.appendChild(acc);
    }
  }

  /* ---------------- TEACHER ---------------- */
  function renderTeacher(host) {
    var wrap = el('div', 'dash');
    var head = el('div', 'dashhead');
    head.innerHTML = '<h2>Teacher dashboard</h2>' +
      '<p class="mini">Add students by username, see who has accepted, and open any student to review their answers.</p>';
    wrap.appendChild(head);

    var tabs = el('div', 'dashtabs');
    tabs.innerHTML =
      '<button class="on" data-tab="roster">Students</button>' +
      '<button data-tab="invite">Add a student</button>' +
      '<button data-tab="pending">Pending invites</button>';
    wrap.appendChild(tabs);

    var panel = el('div', 'dashpanel');
    panel.id = 'teacherPanel';
    wrap.appendChild(panel);

    var detail = el('div', 'dashpanel');
    detail.id = 'studentDetail';
    detail.hidden = true;
    wrap.appendChild(detail);

    host.appendChild(wrap);

    tabs.querySelectorAll('button').forEach(function (b) {
      b.addEventListener('click', function () {
        tabs.querySelectorAll('button').forEach(function (x) { x.classList.remove('on'); });
        b.classList.add('on');
        state.detail = null;
        detail.hidden = true;
        renderTeacherTab(b.dataset.tab);
      });
    });

    renderTeacherTab('roster');
  }

  function renderTeacherTab(tab) {
    var panel = $('#teacherPanel');
    if (!panel) return;
    panel.innerHTML = '';

    if (tab === 'roster') {
      panel.appendChild(el('div', 'dashcardtitle', 'My students'));
      Supa.fetchRoster().then(function (roster) {
        state.roster = roster;
        if (!roster.length) {
          panel.appendChild(el('div', 'emptymini', 'No students yet. Use the "Add a student" tab to send an invitation.'));
          return;
        }
        var table = el('table', 'ledger');
        table.innerHTML = '<thead><tr><th>Student</th><th>Username</th><th>Progress</th><th>Last active</th><th></th></tr></thead>';
        var tb = el('tbody');
        roster.forEach(function (r) {
          var tr = el('tr');
          var pct = r.sections_complete + ' / ' + SECTIONS.length;
          tr.innerHTML =
            '<td><b>' + esc(r.student_display_name || r.student_username) + '</b></td>' +
            '<td class="mono">' + esc(r.student_username) + '</td>' +
            '<td class="mono">' + pct + '</td>' +
            '<td class="mini">' + esc(MavisAuth.timeAgo(r.last_active) || 'never') + '</td>' +
            '<td></td>';
          var view = el('button', 'linkbtn', 'View');
          view.addEventListener('click', function () { openStudent(r.student_id, r.student_username); });
          tr.lastChild.appendChild(view);
          tb.appendChild(tr);
        });
        table.appendChild(tb);
        var wrap = el('div', 'tablewrap');
        wrap.appendChild(table);
        panel.appendChild(wrap);
      });
      return;
    }

    if (tab === 'invite') {
      panel.appendChild(el('div', 'dashcardtitle', 'Invite a student'));
      var form = el('div', 'gatefields');
      var input = el('input', 'ginput');
      input.type = 'text';
      input.placeholder = 'Student username';
      input.id = 'inviteUser';
      form.appendChild(input);
      var btn = el('button', 'btn', 'Send invitation');
      var msg = el('div', 'gatemessage');
      btn.addEventListener('click', function () {
        var name = input.value.trim();
        if (!name) { msg.textContent = 'Enter the student username.'; msg.className = 'gatemessage err'; return; }
        msg.textContent = 'Sending...';
        msg.className = 'gatemessage';
        Supa.inviteStudent(Supa.currentUser.id, name).then(function () {
          msg.textContent = 'Invitation sent to ' + name + '. They will see it in their notifications and must accept.';
          msg.className = 'gatemessage ok';
          input.value = '';
          MavisAuth.loadNotifications();
        }).catch(function (e) {
          msg.textContent = (e && e.message) || 'Could not send the invitation.';
          msg.className = 'gatemessage err';
        });
      });
      form.appendChild(btn);
      form.appendChild(msg);
      var note = el('div', 'gatenote');
      note.textContent = 'The student must already have created an account. You add them by username; ' +
        'they accept before you can see their work.';
      form.appendChild(note);
      panel.appendChild(form);
      return;
    }

    if (tab === 'pending') {
      panel.appendChild(el('div', 'dashcardtitle', 'Invitations awaiting a response'));
      Supa.fetchLinks().then(function (res) {
        var pending = (res.teacher || []).filter(function (l) { return l.status === 'pending'; });
        if (!pending.length) {
          panel.appendChild(el('div', 'emptymini', 'No pending invitations.'));
          return;
        }
        pending.forEach(function (l) {
          var row = el('div', 'inviterow');
          row.innerHTML = '<div><b>' + esc(l.student && l.student.username ? l.student.username : 'unknown') +
            '</b> has not responded yet.</div>';
          panel.appendChild(row);
        });
      });
    }
  }

  function openStudent(studentId, username) {
    var detail = $('#studentDetail');
    if (!detail) return;
    detail.hidden = false;
    detail.innerHTML = '';
    detail.appendChild(el('div', 'dashcardtitle', 'Loading ' + esc(username) + '...'));
    detail.scrollIntoView({ behavior: 'smooth', block: 'start' });

    Supa.fetchStudentDetail(studentId).then(function (d) {
      state.detail = d;
      detail.innerHTML = '';
      var back = el('button', 'linkbtn', '← Back to students');
      back.addEventListener('click', function () { detail.hidden = true; });
      detail.appendChild(back);
      detail.appendChild(el('div', 'dashcardtitle', 'Progress: ' + esc(username)));

      var stats = el('div', 'dashcard');
      var done = d.progress.filter(function (p) { return p.status === 'complete'; }).length;
      var quiz = d.progress.filter(function (p) { return p.section === 's11'; })[0];
      var correct = d.answers.filter(function (a) { return a.is_correct === true; }).length;
      stats.innerHTML = '<div class="statrow">' +
        stat(done + ' / ' + SECTIONS.length, 'sections done') +
        stat(quiz && quiz.score !== null ? quiz.score + ' / ' + quiz.max_score : '—', 'concept check') +
        stat(correct + ' / ' + d.answers.length, 'answers correct') + '</div>';
      detail.appendChild(stats);

      var secBox = el('div', 'dashcard');
      secBox.appendChild(el('div', 'dashcardtitle', 'Sections'));
      var byId = {};
      d.progress.forEach(function (p) { byId[p.section] = p; });
      var list = el('div', 'seclist');
      SECTIONS.forEach(function (s) {
        var p = byId[s.id];
        var row = el('div', 'secrow' + (p && p.status === 'complete' ? ' done' : ''));
        var mark = p && p.status === 'complete' ? '✓' : (p ? '•' : '○');
        var sub = '';
        if (p && p.section === 's11' && p.score !== null) sub = 'Scored ' + p.score + ' / ' + p.max_score;
        else if (p && p.attempts) sub = p.attempts + ' attempts';
        else sub = 'Not started';
        row.innerHTML = '<span class="secmark">' + mark + '</span><span class="secname">' + esc(s.name) +
          '</span><span class="secsub">' + esc(sub) + '</span>';
        list.appendChild(row);
      });
      secBox.appendChild(list);
      detail.appendChild(secBox);

      var ansBox = el('div', 'dashcard');
      ansBox.appendChild(el('div', 'dashcardtitle', 'All answers'));
      if (!d.answers.length) {
        ansBox.appendChild(el('div', 'emptymini', 'No answers recorded yet.'));
      } else {
        var table = el('table', 'ledger');
        table.innerHTML = '<thead><tr><th>When</th><th>Activity</th><th>Q</th><th>Result</th><th>Answer</th></tr></thead>';
        var tb = el('tbody');
        d.answers.forEach(function (a) {
          var tr = el('tr');
          tr.innerHTML =
            '<td class="mono">' + esc(MavisAuth.timeAgo(a.created_at)) + '</td>' +
            '<td class="mono">' + esc(a.activity) + '</td>' +
            '<td class="mono">' + esc(a.question || '—') + '</td>' +
            '<td>' + (a.is_correct === null ? '<span class="pill">—</span>'
                  : a.is_correct ? '<span class="pill g">correct</span>' : '<span class="pill b">wrong</span>') + '</td>' +
            '<td class="mini">' + esc((a.answer_text || '').slice(0, 90)) + '</td>';
          tb.appendChild(tr);
        });
        table.appendChild(tb);
        var w = el('div', 'tablewrap');
        w.appendChild(table);
        ansBox.appendChild(w);
      }
      detail.appendChild(ansBox);

      var actBox = el('div', 'dashcard');
      actBox.appendChild(el('div', 'dashcardtitle', 'Activity timeline'));
      if (!d.activity.length) {
        actBox.appendChild(el('div', 'emptymini', 'Nothing logged yet.'));
      } else {
        var tl = el('div', 'timeline');
        d.activity.forEach(function (a) {
          var row = el('div', 'tlrow');
          row.innerHTML = '<span class="tltime mono">' + esc(MavisAuth.timeAgo(a.created_at)) + '</span>' +
            '<span class="tltxt">' + esc(a.action) +
            (a.detail ? ' — ' + esc(a.detail) : '') + '</span>';
          tl.appendChild(row);
        });
        actBox.appendChild(tl);
      }
      detail.appendChild(actBox);
    });
  }

  window.MavisDash = { mount: mount, refreshStudent: refreshStudent, SECTIONS: SECTIONS };
})();
