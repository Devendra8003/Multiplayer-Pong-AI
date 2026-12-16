
import { useEffect, useRef, useState } from 'react'
import './App.css'

const API_URL = (import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000').replace(/\/$/, '')
const WS_URL = API_URL.replace(/^http/, 'ws')

function App() {
  const [roomCode, setRoomCode] = useState('')
  const [playerName, setPlayerName] = useState('')
  const [player, setPlayer] = useState('')
  const [gameState, setGameState] = useState(null)
  const [screen, setScreen] = useState('lobby')
  const [connection, setConnection] = useState('Connecting...')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const socketRef = useRef(null)
  const canvasRef = useRef(null)
  const touchTargetRef = useRef(null)
  const touchActiveRef = useRef(false)
  const lastTouchDirectionRef = useRef(0)

  function connectToRoom(code) {
    setRoomCode(code)
    setScreen('game')
    setConnection('Connecting...')
    setError('')

    const socket = new WebSocket(`${WS_URL}/ws/${code}`)
    socketRef.current = socket

    socket.onopen = () => {
      setConnection('Connected')
    }

    socket.onmessage = (event) => {
      const message = JSON.parse(event.data)

      if (message.type === 'joined') {
        setPlayer(message.player)
      }

      if (message.type === 'game_state') {
        setGameState(message.state)
      }

      if (message.type === 'error') {
        setError(message.message)
        setConnection('Connection error')
        socket.close()
      }
    }

    socket.onerror = () => {
      setError('Could not connect to the game server.')
      setConnection('Connection error')
    }

    socket.onclose = () => {
      setConnection('Disconnected')
    }
  }

  async function createRoom() {
    setError('')

    if (!playerName.trim()) {
      setError('Please enter your player name.')
      return
    }

    setBusy(true)

    try {
      const response = await fetch(`${API_URL}/api/rooms`, {
        method: 'POST',
      })

      if (!response.ok) {
        throw new Error('Could not create a room.')
      }

      const data = await response.json()
      connectToRoom(data.room_code)
    } catch (err) {
      setError(err.message || 'Something went wrong.')
    } finally {
      setBusy(false)
    }
  }

  async function joinRoom() {
    setError('')

    if (!playerName.trim()) {
      setError('Please enter your player name.')
      return
    }

    if (roomCode.trim().length !== 6) {
      setError('Please enter a valid six-character room code.')
      return
    }

    setBusy(true)

    try {
      const code = roomCode.trim().toUpperCase()

      const response = await fetch(
        `${API_URL}/api/rooms/${code}`
      )

      const data = await response.json()

      if (!response.ok || data.status !== 'available') {
        throw new Error(data.message || 'Room not found.')
      }

      if (data.players_connected >= data.max_players) {
        throw new Error('This room is already full.')
      }

      connectToRoom(code)
    } catch (err) {
      setError(err.message || 'Could not join the room.')
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    const canvas = canvasRef.current

    if (!canvas || !gameState) return

    const context = canvas.getContext('2d')
    const width = 800
    const height = 500

    context.clearRect(0, 0, width, height)

    context.fillStyle = '#101c30'
    context.fillRect(0, 0, width, height)

    context.strokeStyle = '#34445d'
    context.setLineDash([10, 12])
    context.lineWidth = 3
    context.beginPath()
    context.moveTo(width / 2, 0)
    context.lineTo(width / 2, height)
    context.stroke()
    context.setLineDash([])

    context.fillStyle = '#39e6ad'
    context.fillRect(
      0,
      gameState.paddles.player1,
      12,
      90
    )

    context.fillStyle = '#72a9ff'
    context.fillRect(
      width - 12,
      gameState.paddles.player2,
      12,
      90
    )

    context.beginPath()
    context.arc(
      gameState.ball.x,
      gameState.ball.y,
      6,
      0,
      Math.PI * 2
    )
    context.fillStyle = '#39e6ad'
    context.shadowColor = '#39e6ad'
    context.shadowBlur = 15
    context.fill()
    context.shadowBlur = 0

  }, [gameState])

  useEffect(() => {
    if (screen !== 'game') return

    function handleKeyDown(event) {
      const key = event.key.toLowerCase()
      let direction = null

      if (player === 'player1') {
        if (key === 'w') direction = -1
        if (key === 's') direction = 1
      }

      if (player === 'player2') {
        if (key === 'arrowup') direction = -1
        if (key === 'arrowdown') direction = 1
      }

      if (direction !== null) {
        event.preventDefault()

        if (socketRef.current?.readyState === WebSocket.OPEN) {
          socketRef.current.send(JSON.stringify({
            type: 'input',
            direction,
          }))
        }
      }
    }

    function handleKeyUp(event) {
      const key = event.key.toLowerCase()

      const controlledKey =
        (player === 'player1' && ['w', 's'].includes(key)) ||
        (player === 'player2' && ['arrowup', 'arrowdown'].includes(key))

      if (controlledKey && socketRef.current?.readyState === WebSocket.OPEN) {
        socketRef.current.send(JSON.stringify({
          type: 'input',
          direction: 0,
        }))
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('keyup', handleKeyUp)

    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('keyup', handleKeyUp)
    }
  }, [player, screen])


  function sendTouchDirection(direction) {
    if (lastTouchDirectionRef.current === direction) return

    lastTouchDirectionRef.current = direction

    if (socketRef.current?.readyState === WebSocket.OPEN) {
      socketRef.current.send(JSON.stringify({
        type: 'input',
        direction,
      }))
    }
  }

  function handleTouchStart(event) {
    if (!gameState || gameState.status !== 'playing' || !player) return

    event.preventDefault()
    touchActiveRef.current = true
    touchTargetRef.current = event.currentTarget
    event.currentTarget.setPointerCapture(event.pointerId)

    handleTouchMove(event)
  }

  function handleTouchMove(event) {
    if (!touchActiveRef.current || !gameState || !player) return

    event.preventDefault()

    const canvas = canvasRef.current
    if (!canvas) return

    const rect = canvas.getBoundingClientRect()
    if (rect.height <= 0) return

    const touchY = (event.clientY - rect.top) * (500 / rect.height)
    const paddleCenter = gameState.paddles[player] + 45
    const deadZone = 10

    let direction = 0

    if (touchY < paddleCenter - deadZone) {
      direction = -1
    } else if (touchY > paddleCenter + deadZone) {
      direction = 1
    }

    sendTouchDirection(direction)
  }

  function handleTouchEnd(event) {
    if (!touchActiveRef.current) return

    event.preventDefault()
    touchActiveRef.current = false

    sendTouchDirection(0)

    const target = touchTargetRef.current
    touchTargetRef.current = null

    if (target?.hasPointerCapture(event.pointerId)) {
      target.releasePointerCapture(event.pointerId)
    }
  }

  function leaveGame() {
    socketRef.current?.close()
    socketRef.current = null

    setGameState(null)
    setPlayer('')
    setRoomCode('')
    setScreen('lobby')
    setConnection('Disconnected')
    setError('')
  }

  return (
    <main className="app">
      <header className="topbar">
        <div className="brand">
          <span className="brand-icon">P</span>
          <span>
            PONG<span className="brand-highlight">ARENA</span>
          </span>
        </div>

        <div className="connection-status">
          <span className="status-dot"></span>
          Multiplayer Arena
        </div>
      </header>

      {screen === 'lobby' ? (
        <>
          <section className="hero-section">
            <p className="eyebrow">
              THE CLASSIC GAME. A NEW CHALLENGE.
            </p>

            <h1>
              READY TO
              <span> PLAY?</span>
            </h1>

            <p className="hero-description">
              Challenge a friend in real-time multiplayer Pong.
              Create a room or join an existing match.
            </p>
          </section>

          <section className="lobby">
            <div className="lobby-card">
              <div className="card-icon">＋</div>
              <h2>Create a Room</h2>
              <p>Start a new match and invite your opponent.</p>

              <input
                type="text"
                placeholder="Enter your player name"
                value={playerName}
                onChange={(event) => setPlayerName(event.target.value)}
                maxLength={20}
              />

              <button
                className="primary-button"
                onClick={createRoom}
                disabled={busy}
              >
                {busy ? 'PLEASE WAIT...' : 'CREATE GAME'}
                <span>→</span>
              </button>
            </div>

            <div className="divider">
              <span>OR</span>
            </div>

            <div className="lobby-card">
              <div className="card-icon join-icon">↗</div>
              <h2>Join a Room</h2>
              <p>Have a room code? Enter it to join your friend.</p>

              <input
                type="text"
                placeholder="Enter your player name"
                value={playerName}
                onChange={(event) => setPlayerName(event.target.value)}
                maxLength={20}
              />

              <input
                type="text"
                placeholder="Enter room code"
                value={roomCode}
                onChange={(event) =>
                  setRoomCode(event.target.value.toUpperCase())
                }
                maxLength={6}
              />

              <button
                className="secondary-button"
                onClick={joinRoom}
                disabled={busy}
              >
                {busy ? 'PLEASE WAIT...' : 'JOIN GAME'}
                <span>→</span>
              </button>
            </div>
          </section>

          {error && (
            <p className="game-message error-message">{error}</p>
          )}

          <section className="game-preview">
            <div className="preview-header">
              <span>GAME PREVIEW</span>
              <span className="preview-tag">READY TO PLAY</span>
            </div>

            <div className="preview-board">
              <div className="player-label left-player">
                PLAYER 01
                <strong>00</strong>
              </div>

              <div className="center-line"></div>
              <div className="preview-ball"></div>
              <div className="preview-paddle left-paddle"></div>
              <div className="preview-paddle right-paddle"></div>

              <div className="player-label right-player">
                PLAYER 02
                <strong>00</strong>
              </div>
            </div>

            <p className="preview-footer">
              TWO PLAYERS. ONE ARENA. INFINITE COMPETITION.
            </p>
          </section>
        </>
      ) : (
        <section className="live-game">
          <div className="game-heading">
            <div>
              <p className="eyebrow">MULTIPLAYER MATCH</p>
              <h2>ROOM: {roomCode}</h2>
              <p className="game-subtitle">
                You are {player || 'joining...'}
              </p>
            </div>

            <button className="secondary-button leave-button" onClick={leaveGame}>
              LEAVE GAME
            </button>
          </div>

          <div className="game-status">
            <span className="status-dot"></span>
            {connection}
          </div>

          <div className="scoreboard">
            <div className="score-player">
              <span>PLAYER 01</span>
              <strong>{gameState?.scores.player1 ?? 0}</strong>
            </div>

            <div className="score-player">
              <span>PLAYER 02</span>
              <strong>{gameState?.scores.player2 ?? 0}</strong>
            </div>
          </div>

          <div className="live-board">
            <canvas
              ref={canvasRef}
              width="800"
              height="500"
              onPointerDown={handleTouchStart}
              onPointerMove={handleTouchMove}
              onPointerUp={handleTouchEnd}
              onPointerCancel={handleTouchEnd}
            />
          </div>

          {!gameState || gameState.status === 'waiting' ? (
            <p className="game-message">
              Waiting for the second player to join...
            </p>
          ) : gameState.status === 'finished' ? (
            <p className="game-message">
              {gameState.winner} wins the match!
            </p>
          ) : (
            <p className="game-message">
              {player === 'player1'
                ? 'Use W and S or drag the game board to move your paddle.'
                : 'Use arrow keys or drag the game board to move your paddle.'}
            </p>
          )}

          {error && (
            <p className="game-message error-message">{error}</p>
          )}
        </section>
      )}

      <footer>
        <p>© 2026 PONG ARENA · BUILT FOR FRIENDLY COMPETITION</p>
      </footer>
    </main>
  )
}

export default App
