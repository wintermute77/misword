# Title
Session control and recovery

# Epic Statement
**As a** session owner,
**I want** to control how the session runs, recover from interrupted rounds and lost connections, and end the session when the group is finished,
**So that** the group can keep playing through interruptions and finish the session cleanly.

# Business Context
A Misword session has no fixed number of rounds and no automatic winning condition, so it runs until the session owner decides to end it. Players can leave at any time, and players who refresh their browser or briefly lose their connection should keep their identity, score and place in the current round. If a technical issue stops a round from finishing, the session owner can void it. If the session owner leaves or disconnects for good, another connected player takes over with the same controls. The server is the authority for session membership, ownership, round state and scores. Abandoned and completed sessions expire, and their session codes can then be reused.

# Scope Summary
- An overflow menu gives each player the actions that suit the current phase and their ownership, and actions that cannot be undone ask for confirmation first.
- The session owner can close voting early, and can void a round in progress or the latest round result, with scores and selection history reversed exactly once.
- Players can leave the session, and ownership passes to another connected player when the session owner transfers it, leaves or disconnects.
- The session owner can end the session, and every player sees a final leaderboard in which tied players share a rank and departed players are included.
- Players who refresh or lose their connection are restored to their session, and abandoned sessions expire.

# Child Tickets
1. Show a phase-aware overflow menu and confirm irreversible actions
2. Close voting early and void rounds in progress or just revealed
3. Leave a session and transfer session ownership
4. End the session and show the final leaderboard
5. Recover lost connections and expire abandoned sessions

# Design References
- Desktop | Small Desktop | Tablet | Mobile

# Out of Scope
- Removing players, including inactive players, by the session owner
- Rate limiting of session code entry
- Persistent player profiles or leaderboards across sessions
- Competitive game modes, fixed-length games and alternative winning conditions
- Explicit player readiness acknowledgements

# Gap Analysis
No gaps identified.
