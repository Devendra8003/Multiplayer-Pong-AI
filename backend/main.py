
import asyncio
import os
import random

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from game import (
    BOARD_HEIGHT,
    BOARD_WIDTH,
    create_initial_state,
    move_paddle,
    update_game,
)

app = FastAPI(
    title="Multiplayer Pong API",
    description="Real-time multiplayer Pong game",
    version="1.0.0",
)

allowed_origins = [
    origin.strip().rstrip("/")
    for origin in os.getenv(
        "FRONTEND_URLS",
        "http://localhost:5173,http://127.0.0.1:5173",
    ).split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Store all active multiplayer rooms.
rooms = {}


def generate_room_code():
    """Generate a unique six-character room code."""

    characters = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"

    while True:
        code = "".join(
            random.choices(characters, k=6)
        )

        if code not in rooms:
            return code


@app.post("/api/rooms")
async def create_room():
    """Create a new multiplayer Pong room."""

    room_code = generate_room_code()

    rooms[room_code] = {
    "state": create_initial_state(),
    "players": {},
    "directions": {
        "player1": 0,
        "player2": 0,
    },
    "game_task": None,
}

    return {
        "room_code": room_code,
        "player": "player1",
        "status": "created",
        "board": {
            "width": BOARD_WIDTH,
            "height": BOARD_HEIGHT,
        },
    }


async def broadcast_state(room):
    """Send the current game state to every connected player."""

    message = {
        "type": "game_state",
        "state": room["state"],
    }

    for websocket in list(room["players"].values()):
        await websocket.send_json(message)



async def game_loop(room):
    """Run the game at approximately 60 frames per second."""

    try:
        while room["state"]["status"] == "playing":

            for player, direction in room["directions"].items():
                move_paddle(
                    room["state"],
                    player,
                    direction,
                )

            update_game(room["state"])

            await broadcast_state(room)

            await asyncio.sleep(1 / 60)

    finally:
        room["game_task"] = None


@app.get("/api/rooms/{room_code}")
async def get_room(room_code: str):
    """Check whether a multiplayer room exists."""

    room_code = room_code.upper()
    room = rooms.get(room_code)

    if room is None:
        return {
            "status": "error",
            "message": "Room not found.",
        }

    return {
        "status": "available",
        "room_code": room_code,
        "players_connected": len(room["players"]),
        "max_players": 2,
    }


@app.websocket("/ws/{room_code}")
async def websocket_endpoint(websocket: WebSocket, room_code: str):
    """Connect a player to a multiplayer game room."""

    room_code = room_code.upper()
    room = rooms.get(room_code)

    if room is None:
        await websocket.accept()
        await websocket.send_json({
            "type": "error",
            "message": "Room not found.",
        })
        await websocket.close()
        return

    if len(room["players"]) >= 2:
        await websocket.accept()
        await websocket.send_json({
            "type": "error",
            "message": "Room is full.",
        })
        await websocket.close()
        return

    player = (
        "player1"
        if "player1" not in room["players"]
        else "player2"
    )

    await websocket.accept()
    room["players"][player] = websocket

    await websocket.send_json({
        "type": "joined",
        "player": player,
        "room_code": room_code,
    })

    if len(room["players"]) == 2:
        room["state"]["status"] = "playing"

        room["game_task"] = asyncio.create_task(
            game_loop(room)
        )

    await broadcast_state(room)

    try:
        while True:
            data = await websocket.receive_json()

            if data.get("type") == "input":
                direction = data.get("direction")

                if direction in (-1, 0, 1):
                    room["directions"][player] = direction

    except WebSocketDisconnect:
        room["players"].pop(player, None)
        room["directions"][player] = 0

        room["state"]["status"] = "waiting"

        if room["game_task"] is not None:
            room["game_task"].cancel()
            room["game_task"] = None

        if not room["players"]:
            rooms.pop(room_code, None)
        else:
            await broadcast_state(room)


@app.get("/")
async def home():
    return {
        "message": "Multiplayer Pong Backend is running!",
        "status": "success",
    }


@app.get("/health")
async def health_check():
    return {
        "status": "healthy",
    }
