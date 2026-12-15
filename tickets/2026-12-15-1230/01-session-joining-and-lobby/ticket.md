# Title
Session joining and lobby

# Epic Statement
**As a** player,
**I want** to start or join a session on my mobile phone, set my player identity and gather with the other players in a session lobby,
**So that** a group playing together in person can begin a game of Misword quickly, without creating an account.

# Business Context
Misword is a new quickfire word-association and deduction game for groups of players who are physically together. It is played in a web browser on mobile phones, and the phones should support the game rather than dominate it. The initial prototype prioritises frictionless session creation and joining, automatically generated and editable player identities, and live session and round-state synchronisation. No account creation or authentication is required.

# Scope Summary
- A player can start a session, becomes the session owner, and receives a four-digit session code and a shareable session URL.
- A player can join a session by entering the four-digit session code or by following the session URL.
- Each player who joins receives a randomly generated handle, a randomly selected player icon and a score of zero, and can change their handle and icon.
- The session lobby shows the session code, the sharing controls, a live-updating list of players and the session owner, and lets the session owner start a round once at least three connected players are in the session lobby.
- Every player who arrives, including a player who joins while a round is in progress, is added to the session lobby and counts towards the minimum once connected. A waiting player is excluded only from the round in progress.

# Child Tickets
1. Host the application on Cloudflare Workers with live updates
2. Create a session from the landing screen
3. Join a session by session code or session URL
4. Show the session lobby with players, invite links and round start
5. Edit player handle and icon from the identity sheet

# Design References
- Desktop | Small Desktop | Tablet | Mobile

# Out of Scope
- Player accounts and authentication
- Sophisticated anti-abuse mechanisms, including rate-limited session code entry
- A dedicated player management screen
- Persistent cross-session player profiles
- Removal of inactive players by the session owner

# Open Questions
- What is the maximum group size?
- What are the exact viewport breakpoints?
- What icon set and generated handle vocabulary will be used?
- What framework, transport and persistence will be used?

# Gap Analysis
No gaps identified.

# Observations

- **Terminology:** the four-digit code used to join a session — wording used: "session code" (the input also uses "invite code"). Consider whether a dictionary entry should be added.
