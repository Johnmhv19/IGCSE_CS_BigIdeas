# IGCSE_CS_BigIdeas

A platform to practice Cambridge IGCSE Computer Science 0478 (2026-2028) Big ideas

## Lessons

| Topic | Description | Link |
|---|---|---|
| **5.1 & 5.2** | The internet and the World Wide Web - Digital currency | [Open the lesson](topic-5-internet-digital-currency/index.html) |

### Topic 5.1 & 5.2 - The Internet and its Uses

An interactive concept-learning lesson for a 60-minute tutoring session, built around
one running scenario (a gaming content creator launching a channel).

**Covers**

- **5.1** - internet vs WWW, URL structure, HTTP and HTTPS, web browser functions,
  how a page is located, retrieved and displayed, cookies (session and persistent)
- **5.2** - digital currency, blockchain process and how it tracks transactions

**Features**

- 14 sections, each with a hands-on activity and instant feedback
- Click-to-place interactions designed for tablet and touchscreen use
- Tutor notes on every section, with common misconceptions and extension questions
- A 12-question concept check with explanations and a final teach-back section
- Illustrated device cards for the five components of the page-retrieval journey
- Self-contained: no build step, no external assets, works offline

Syllabus reference: Cambridge IGCSE Computer Science 0478, syllabus for 2026, 2027 and 2028.

## Accounts, progress tracking and teacher dashboards

The lesson optionally runs with real student and teacher accounts, backed by Supabase.
Students sign up with a username and password, their answers and section progress are
saved, and a teacher can add students by username, review every student's work and
answers, and follow activity over time. Students must accept an invitation before any
of their work is shared.

Without a backend configured the lesson still works exactly as before, just without
saving progress.

Setup instructions: [SETUP.md](topic-5-internet-digital-currency/SETUP.md)

### Viewing locally

Open topic-5-internet-digital-currency/index.html directly in any browser, or serve it:

    python3 -m http.server

