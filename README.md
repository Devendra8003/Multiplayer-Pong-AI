# Multiplayer Pong Arena

A real-time, browser-based multiplayer Pong game where two players can compete against each other using separate browser sessions.

## Live Demo

**Play PONGARENA:** https://pongarena-frontend.onrender.com

**Backend Service:** https://pongarena-backend.onrender.com

**API Documentation:** https://pongarena-backend.onrender.com/docs

The application is deployed on Render.

## Features

- Create a multiplayer game room.
- Join an existing room using a six-character room code.
- Real-time communication using WebSockets.
- Server-authoritative ball and paddle movement.
- Synchronized game state and scores.
- First player to reach 5 points wins.
- Interactive game board built with HTML5 Canvas.
- Responsive user interface.

## Technology Stack

**Frontend**
- React
- JavaScript
- Vite
- HTML5 Canvas
- CSS

**Backend**
- Python
- FastAPI
- WebSockets
- Uvicorn

## Project Structure

```text
Multiplayer-Pong-AI/
├── backend/
│   ├── game.py
│   ├── main.py
│   └── requirements.txt
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── App.jsx
│   │   ├── App.css
│   │   ├── index.css
│   │   └── main.jsx
│   ├── package.json
│   └── vite.config.js
├── .gitignore
└── README.md
```

## Prerequisites

- Python 3.12 or later
- Node.js and npm
- Git

## Installation and Setup

### 1. Clone the repository

```bash
git clone https://github.com/Devendra8003/Multiplayer-Pong-AI.git
cd Multiplayer-Pong-AI
```

### 2. Start the Backend

Open a terminal in the project folder:

```powershell
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
python -m uvicorn main:app --reload
```

Backend URL: http://127.0.0.1:8000

API documentation: http://127.0.0.1:8000/docs

### 3. Start the Frontend

Open a second terminal in the project folder:

```powershell
cd frontend
npm install
npm run dev
```

Frontend URL: http://localhost:5173

Keep both servers running while playing.

## How to Play

1. Open the application in your browser.
2. Select **Create a Room**.
3. Share the generated room code with another player.
4. The second player selects **Join a Room**.
5. Enter the room code.
6. The match starts when both players connect.
7. Move your paddle to hit the ball and score points.
8. The first player to reach 5 points wins.

### Keyboard Controls

| Player | Move Up | Move Down |
|---|---|---|
| Player 1 | W | S |
| Player 2 | Arrow Up | Arrow Down |

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | `/` | Backend status |
| GET | `/health` | Health check |
| POST | `/api/rooms` | Create a game room |
| GET | `/api/rooms/{room_code}` | Check room availability |
| WebSocket | `/ws/{room_code}` | Connect players and exchange game updates |

## Architecture

The backend acts as the authoritative game server.

- FastAPI handles HTTP requests and room management.
- WebSockets enable real-time communication between players.
- The server manages paddle movement, ball movement, collisions and scoring.
- The game loop updates the game approximately 60 times per second.
- The server broadcasts the shared game state to connected players.
- React manages the frontend interface.
- HTML5 Canvas renders the game board.

## Current Limitations

- Active rooms are stored in server memory.
- Restarting the backend removes active rooms.
- The current implementation is designed for a single backend process.
- User authentication and persistent match history are not implemented.

## Production Build

To create a frontend production build:

```powershell
cd frontend
npm run build
```

The generated production files are available in `frontend/dist/`.

## License

Developed as a multiplayer Pong assignment.
