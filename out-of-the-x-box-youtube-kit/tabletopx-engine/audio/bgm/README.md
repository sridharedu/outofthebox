# Background Music Mood Library (Track 2)

Drop your royalty-free MP3/WAV/M4A instrumental loops into the matching mood folder:

- `tension/` — High-stakes countdowns, crashes, urgent conflict
- `mystery/` — Investigative hooks, dark setups, unanswered questions
- `analytical/` — Charts, math breakdowns, system explanations
- `reveal/` — Major plot twists, smoking-gun evidence, conclusions
- `calm/` — Openings, historical context, breather transitions

When rendering an episode, `render.py` selects a mood track per chapter (`chapter.mood`), crossfades smoothly (`1.5s–2.5s`) between mood shifts, and ducks Track 2 down to `-18 to -22 dB` beneath Track 1 narration via sidechain compression.

If a mood folder is empty, the render proceeds cleanly without BGM (no failure, no dummy audio).
