import type { ClientMessage, ResultView, SessionView } from '../shared/protocol.ts'
import { StartGame } from './Lobby.tsx'
import { phaseLabel } from './snapshot.ts'
import { formatPoints, VOIDED_TEXT } from './reveal-text.ts'

// WF-08A: the round results (ticket 13). Everyone in the session sees the same screen. A voided
// round shows no secrets: its result holds none (Scenario 25).

export function RevealScreen({
  view,
  result,
  send,
}: {
  view: SessionView
  result: ResultView
  send: (message: ClientMessage) => boolean
}) {
  const handleOf = (id: string) =>
    view.players.find((p) => p.id === id)?.handle ?? 'Departed player'
  const isOwner = view.players.find((p) => p.id === view.you)?.isOwner ?? false
  const totalVotes = (result.correctVotes ?? 0) + (result.incorrectVotes ?? 0)

  return (
    <main className="screen reveal-screen">
      <header className="status-bar">
        <span className="phase-pill type-kicker">
          Round {result.number} / {phaseLabel(view.phase)}
        </span>
        <span className="type-body connection">{view.code}</span>
      </header>

      {result.voided ? (
        <p className="type-body reveal-voided">{VOIDED_TEXT}</p>
      ) : (
        <>
          <section className="choice-section">
            <h2 className="type-kicker">The target was</h2>
            <ol className="choice-list">
              {result.items!.map((item, index) => {
                const isTarget = index === result.targetIndex
                return (
                  <li key={index} className={`choice-row ${isTarget ? 'is-target' : ''}`.trim()}>
                    <div className="choice-hit">
                      <span className="choice-label type-item">{item}</span>
                      <span className="choice-badge type-kicker">{isTarget ? 'Target' : ''}</span>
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

      <table className="results-table type-body">
        <thead>
          <tr>
            <th scope="col" className="type-kicker">
              Player
            </th>
            {!result.voided && (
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
              {!result.voided && (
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

      <footer className="lobby-footer round-footer">
        {isOwner ? (
          <StartGame view={view} send={send} label="Next round" />
        ) : (
          <p className="type-body hint">Waiting for the next round</p>
        )}
      </footer>
    </main>
  )
}
