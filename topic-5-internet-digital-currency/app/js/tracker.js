/* ============================================================================
   Progress tracking.

   The lesson calls markDone(sectionId) whenever a student finishes an
   activity. We hook that one function so every activity is captured without
   touching the lesson's own logic.

   Individual answers are recorded separately by recordAnswer(), which the
   lesson's multiple-choice handlers call.
   ============================================================================ */
(function () {
  var attemptId = 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  var SECTION_NAME = {
    s0: 'Warm-up', s1: 'Internet vs WWW', s2: 'Inside a URL', s3: 'HTTP vs HTTPS',
    s4: "The browser's jobs", s5: 'Press Enter', s6: 'Cookies', s7: 'Digital currency',
    s8: 'Inside a blockchain', s9: 'Track the money', s10: 'Tamper test',
    s11: 'Concept check', s12: 'Teach it back', s13: 'Summary sheet'
  };

  var SECTION_MAX = {
    s0: 3, s1: 10, s2: 3, s3: 4, s4: 6, s5: 5, s6: 4, s7: 6, s8: 6,
    s9: 4, s10: 1, s11: 12, s12: 7, s13: 0
  };

  function enabled() {
    return !!(window.Supa && Supa.currentUser && Supa.isConfigured());
  }

  /* ---------- record a single answer ---------- */
  function recordAnswer(activity, question, isCorrect, answerText, score, maxScore) {
    if (!enabled()) return;
    try {
      Supa.saveAnswer({
        topic: 'topic-5',
        activity: activity,
        question: String(question),
        is_correct: isCorrect === null || isCorrect === undefined ? null : !!isCorrect,
        answer_text: answerText === undefined || answerText === null ? null : String(answerText).slice(0, 300),
        score: score === undefined ? null : score,
        max_score: maxScore === undefined ? null : maxScore,
        attempt: attemptId
      });
    } catch (e) { /* offline / not configured: fail quietly */ }
  }

  /* ---------- section completion ---------- */
  function recordSection(sectionId, score, maxScore) {
    if (!enabled()) return;
    try {
      Supa.saveProgress({
        topic: 'topic-5',
        section: sectionId,
        status: 'complete',
        score: score === undefined ? null : score,
        max_score: maxScore === undefined ? null : maxScore,
        attempts: 1
      });
      Supa.logActivity({
        topic: 'topic-5',
        section: sectionId,
        action: sectionId === 's11' ? 'quiz_submitted' : 'section_complete',
        detail: SECTION_NAME[sectionId] || sectionId
      });
      if (window.MavisDash) MavisDash.refreshStudent();
    } catch (e) { /* ignore */ }
  }

  /* ---------- hook the lesson's markDone ---------- */
  function install() {
    if (typeof window.markDone !== 'function') return false;
    var original = window.markDone;
    window.markDone = function (sectionId) {
      try { original(sectionId); } catch (e) { /* keep going */ }
      recordSection(sectionId);
    };
    return true;
  }

  window.MavisTrack = {
    recordAnswer: recordAnswer,
    recordSection: recordSection,
    install: install,
    attemptId: attemptId,
    SECTION_NAME: SECTION_NAME,
    SECTION_MAX: SECTION_MAX
  };

  window.addEventListener('DOMContentLoaded', function () {
    setTimeout(install, 300);
  });
})();
