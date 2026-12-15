import { describe, expect, it } from 'vitest'
import { SessionView } from '../shared/protocol.ts'
import { projectFor } from './projection.ts'
import { connect, createSession, disconnect } from './session.ts'

describe('session state', () => {
  it('starts in the lobby at revision 0 with no connections', () => {
    expect(createSession('s1')).toEqual({
      sessionId: 's1',
      phase: 'lobby',
      revision: 0,
      connections: [],
    })
  })

  it('increments the revision on each connect and disconnect, keeping connection order', () => {
    let state = createSession('s1')
    state = connect(state, 'a')
    state = connect(state, 'b')
    state = disconnect(state, 'a')
    expect(state.revision).toBe(3)
    expect(state.connections).toEqual(['b'])
  })

  it('ignores a repeated connect or an unknown disconnect, so the revision does not change', () => {
    const state = connect(createSession('s1'), 'a')
    expect(connect(state, 'a')).toBe(state)
    expect(disconnect(state, 'zzz')).toBe(state)
  })
})

describe('projectFor', () => {
  const state = connect(connect(createSession('s1'), 'a'), 'b')

  it('marks only the viewer as "you"', () => {
    expect(projectFor(state, 'b').connections).toEqual([
      { id: 'a', you: false },
      { id: 'b', you: true },
    ])
  })

  it('contains nothing beyond the declared view type', () => {
    // Parsing strips unknown keys, so equality proves there are none.
    const view = projectFor(state, 'a')
    expect(view).toEqual(SessionView.parse(view))
  })
})
