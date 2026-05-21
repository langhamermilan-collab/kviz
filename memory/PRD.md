# KVÍZ.LAN – Multiplayer Quiz App

## Original Problem
User asked for a Godot/Windows app, but we built a **web app** (chosen by user) for LAN-style multiplayer quiz: 5 rounds × 10 questions, three question types (mc/open/multi), host-graded for open & multi-answer, players can revisit & edit answers within a round, JSON/CSV question import. App is in Czech.

## Architecture
- **Backend**: FastAPI + MongoDB, REST polling (1.5s). Routes under `/api`.
- **Frontend**: React Router (3 routes), Tailwind + neo-brutalist styling (Bebas Neue + Work Sans + Space Mono), no external real-time lib (polling).
- **Data**: single `games` collection, players embedded with random tokens.

## User Personas
- **Moderátor (host)**: creates room, uploads JSON/CSV questions, starts game, navigates questions, locks rounds, manually grades open/multi answers, reveals results.
- **Hráč (player)**: joins via room code + nickname, answers and revisits questions within a round, sees leaderboard.

## Core Requirements (static)
1. 5 rounds × 10 questions
2. Three question types: `mc` (a-e auto-graded), `open` (host grades), `multi` (host grades, list)
3. Player navigation prev/next within round, answer editing until round is locked
4. Host JSON/CSV import + sample quiz button
5. Round + final leaderboards
6. Multiplayer over WiFi/internet via browser

## Implemented (Feb 2026)
- ✅ Full backend with create/join/state/answer/host-controls endpoints
- ✅ Landing page (create + join), JSON/CSV parsing, "Use Sample" button
- ✅ Host control panel: lobby with player list, question display with answered counts, navigation grid, lock-round, grading panel (auto-MC + manual buttons), round + final results
- ✅ Player view: lobby, MC tiles in 5 Kahoot-style colours, open & multi textareas with auto-save on blur, prev/next nav with answered indicators, locked-round notice, results + final leaderboard
- ✅ Neo-brutalist UI per design guidelines (pastel yellow #FFF9A6 background, hard shadows, thick borders)
- ✅ Sample quiz at `/app/sample-quiz.json` (real Czech trivia, 5 rounds × 10 questions)
- ✅ Backend tested: 22/22 pytest tests pass for entire game lifecycle

### Iteration 2 (Feb 2026)
- ✅ Image attachments per question (`image` URL field in JSON/CSV) – displayed on host & player views
- ✅ New question type `guess` (tipovací) – manual host grading with 0 / 1 / 2 b. buttons
- ✅ `open` and `multi` grading expanded from binary to three-tier: 0 / 0,5 / 1 b. buttons
- ✅ Backend refactored: `graded_correct: bool` replaced by `points: float` for fractional scoring
- ✅ Czech-style score formatting (0,5 with comma) via `lib/format.js`

## Backlog (P0/P1/P2)
- **P1**: Persist host session via host_token URL param so host can refresh without losing access.
- **P1**: WebSocket upgrade for lower-latency live state (currently 1.5s polling)
- **P2**: Question timer per question (optional)
- **P2**: Sound effects / animations on answer reveal
- **P2**: Export final results as CSV / share image
- **P2**: Question images attachments
- **P2**: Pause game, kick player, allow late-join toggle

## Notes
- Host token is stored in `localStorage.host_token_{CODE}` after creation. Player token in `player_token_{CODE}`.
- MC scoring is automatic; open/multi need host clicks before "Show results".
- DB name + Mongo URL from env. No external integrations or LLM used.
