import { useState, type ReactNode } from 'react'
import type {
  ClientMessage,
  LeaderboardEntry,
  ResultView,
  SessionView,
} from '../shared/protocol.ts'
import { StartGame } from './Lobby.tsx'
import { formatPoints, voidedText } from './reveal-text.ts'

// The screen between rounds: WF-08A, the round results (ticket 13), and WF-08B, the leaderboard
// (ticket 14). Everyone in the session sees it. It opens on the results; each player switches
// views for themselves. LobbyPage keys it by round, so every new result opens on the results.
// A round voided before its results were shown has no secrets: its result holds none (ticket 13,
// Scenario 25; ticket 18, Scenario 13).

export function RevealScreen({
  view,
  result,
  leaderboard,
  send,
  menu,
}: {
  view: SessionView
  // Null for a player who wasn't in the round: they see the leaderboard only (ticket 15).
  result: ResultView | null
  leaderboard: LeaderboardEntry[]
  send: (message: ClientMessage) => boolean
  // The overflow menu button (ticket 17).
  menu?: ReactNode
}) {
  const [chosen, setShowing] = useState<'results' | 'leaderboard'>('results')
  const showing = result ? chosen : 'leaderboard'
  const number = result?.number ?? view.roundNumber
  const owner = view.players.find((p) => p.isOwner)
  // Players who left are missing from the player list, but the leaderboard keeps their handle.
  const handleOf = (id: string) =>
    view.players.find((p) => p.id === id)?.handle ??
    leaderboard.find((e) => e.playerId === id)?.handle ??
    'Departed player'
  const isOwner = view.players.find((p) => p.id === view.you)?.isOwner ?? false
  const totalVotes = (result?.correctVotes ?? 0) + (result?.incorrectVotes ?? 0)

  return (
    <main className="screen reveal-screen">
      <header className="status-bar">
        <h1 className="phase-pill type-kicker">
          {showing === 'results' ? `Round ${number} results` : `After round ${number}`}
        </h1>
        <span className="status-actions">
          <span className="type-body connection">{view.code}</span>
          {menu}
        </span>
      </header>

      {showing === 'leaderboard' || !result ? (
        <Leaderboard
          entries={leaderboard}
          you={view.you}
          onBack={result ? () => setShowing('results') : null}
        />
      ) : (
        <>
          {result.voided && <p className="type-body reveal-voided">{voidedText(result)}</p>}
          {/* A result voided after it was shown keeps its secrets (ticket 18, Scenario 15). */}
          {result.items !== null && (
            <>
              <section className="choice-section">
                <h2 className="type-kicker">The target was</h2>
                <ol className="choice-list">
                  {result.items!.map((item, index) => {
                    const isTarget = index === result.targetIndex
                    return (
                      <li
                        key={index}
                        className={`choice-row ${isTarget ? 'is-target' : ''}`.trim()}
                      >
                        <div className="choice-hit">
                          <span className="choice-label type-item">{item}</span>
                          <span className="choice-badge type-kicker">
                            {isTarget ? 'Target' : ''}
                          </span>
                        </div>
                      </li>
                    )
                  })}
                </ol>
              </section>

              <section className="reveal-summary">
                <p className="type-heading">{handleOf(result.guesserId!)} was the guesser</p>
                <p className="type-body">
                  {result.guess === null
                    ? 'No guess made'
                    : `Guessed ${result.items![result.guess]} / ${
                        result.guess === result.targetIndex ? 'correct' : 'incorrect'
                      }`}
                </p>
                <p className="type-body">
                  {result.incorrectVotes} of {totalVotes} votes were incorrect
                </p>
              </section>
            </>
          )}

          <button className="link-button type-body" onClick={() => setShowing('leaderboard')}>
            View leaderboard
          </button>
          <table className="results-table type-body">
            <thead>
              <tr>
                <th scope="col" className="type-kicker">
                  Player
                </th>
                {result.items !== null && (
                  <th scope="col" className="type-kicker">
                    Voted for
                  </th>
                )}
                <th scope="col" className="type-kicker points">
                  Pts
                </th>
              </tr>
            </thead>
            <tbody>
              {result.rows.map((row) => (
                <tr key={row.playerId}>
                  <th scope="row">
                    {handleOf(row.playerId)}
                    {row.playerId === view.you && ' (you)'}
                  </th>
                  {result.items !== null && (
                    <td>
                      {row.playerId === result.guesserId
                        ? '\u2013'
                        : row.votedFor === null
                          ? 'No vote'
                          : handleOf(row.votedFor)}
                    </td>
                  )}
                  <td className="points">{formatPoints(row.points)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      <footer className="lobby-footer round-footer">
        {isOwner ? (
          <StartGame view={view} send={send} label="Next round" />
        ) : (
          <p className="type-body hint">Waiting for {owner?.handle ?? 'the session owner'}...</p>
        )}
      </footer>
    </main>
  )
}

// WF-08B (ticket 14): rank, handle, round change and total, with the change and the total
// visibly different. Tied players share a rank.
function Leaderboard({
  entries,
  you,
  onBack,
}: {
  entries: LeaderboardEntry[]
  you: string
  onBack: (() => void) | null
}) {
  return (
    <section className="leaderboard">
      <h2 className="type-heading">Leaderboard</h2>
      {onBack && (
        <button className="link-button type-body" onClick={onBack}>
          View round results
        </button>
      )}
      <ol className="leaderboard-list">
        {entries.map((entry) => (
          <li key={entry.playerId} className="leaderboard-row type-body">
            <span className="leaderboard-rank">{entry.rank}.</span>
            <span className="leaderboard-name">
              {entry.handle}
              {entry.playerId === you && ' (you)'}
              {entry.departed && <span className="hint"> (left)</span>}
            </span>
            <span
              className="leaderboard-change"
              aria-label={`Round ${formatPoints(entry.roundChange)}`}
            >
              {formatPoints(entry.roundChange)}
            </span>
            <span className="leaderboard-total type-score" aria-label={`Total ${entry.total}`}>
              {entry.total}
            </span>
          </li>
        ))}
      </ol>
    </section>
  )
}
