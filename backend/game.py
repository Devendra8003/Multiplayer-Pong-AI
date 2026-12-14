
import random

# Game board dimensions
BOARD_WIDTH = 800
BOARD_HEIGHT = 500

# Paddle configuration
PADDLE_WIDTH = 12
PADDLE_HEIGHT = 90
PADDLE_SPEED = 7

# Ball configuration
BALL_SIZE = 12
BALL_SPEED = 5

# Winning score
WINNING_SCORE = 5

def create_initial_state():
    """Create the starting state for a new Pong game."""

    return {
        "ball": {
            "x": BOARD_WIDTH / 2,
            "y": BOARD_HEIGHT / 2,
            "velocity_x": random.choice([-BALL_SPEED, BALL_SPEED]),
            "velocity_y": random.choice([-3, 3]),
        },
        "paddles": {
            "player1": BOARD_HEIGHT / 2 - PADDLE_HEIGHT / 2,
            "player2": BOARD_HEIGHT / 2 - PADDLE_HEIGHT / 2,
        },
        "scores": {
            "player1": 0,
            "player2": 0,
        },
        "status": "waiting",
        "winner": None,
    }

def move_paddle(state, player, direction):
    """Move a player's paddle up or down."""

    if player not in ("player1", "player2"):
        return

    if direction not in (-1, 0, 1):
        return

    current_y = state["paddles"][player]

    new_y = current_y + direction * PADDLE_SPEED

    # Keep the paddle inside the board.
    new_y = max(
        0,
        min(new_y, BOARD_HEIGHT - PADDLE_HEIGHT)
    )

    state["paddles"][player] = new_y

def update_ball(state):
    """Move the ball and handle top and bottom wall collisions."""

    if state["status"] != "playing":
        return

    ball = state["ball"]

    # Move the ball.
    ball["x"] += ball["velocity_x"]
    ball["y"] += ball["velocity_y"]

    radius = BALL_SIZE / 2

    # Bounce off the top wall.
    if ball["y"] - radius <= 0:
        ball["y"] = radius
        ball["velocity_y"] = abs(ball["velocity_y"])

    # Bounce off the bottom wall.
    elif ball["y"] + radius >= BOARD_HEIGHT:
        ball["y"] = BOARD_HEIGHT - radius
        ball["velocity_y"] = -abs(ball["velocity_y"])

def check_paddle_collision(state):
    """Detect ball collisions with both paddles."""

    ball = state["ball"]
    radius = BALL_SIZE / 2

    # Player 1 paddle (left side).
    if (
        ball["velocity_x"] < 0
        and ball["x"] - radius <= PADDLE_WIDTH
        and state["paddles"]["player1"] <= ball["y"] <=
        state["paddles"]["player1"] + PADDLE_HEIGHT
    ):
        ball["x"] = PADDLE_WIDTH + radius
        ball["velocity_x"] = abs(ball["velocity_x"])

    # Player 2 paddle (right side).
    elif (
        ball["velocity_x"] > 0
        and ball["x"] + radius >= BOARD_WIDTH - PADDLE_WIDTH
        and state["paddles"]["player2"] <= ball["y"] <=
        state["paddles"]["player2"] + PADDLE_HEIGHT
    ):
        ball["x"] = BOARD_WIDTH - PADDLE_WIDTH - radius
        ball["velocity_x"] = -abs(ball["velocity_x"])

def reset_ball(state, direction):
    """Return the ball to the center after a point."""

    state["ball"] = {
        "x": BOARD_WIDTH / 2,
        "y": BOARD_HEIGHT / 2,
        "velocity_x": direction * BALL_SPEED,
        "velocity_y": random.choice([-3, 3]),
    }

def check_score(state):
    """Award points when the ball passes a paddle."""

    ball = state["ball"]

    # Player 2 scores when the ball passes the left side.
    if ball["x"] < 0:
        state["scores"]["player2"] += 1
        reset_ball(state, 1)

    # Player 1 scores when the ball passes the right side.
    elif ball["x"] > BOARD_WIDTH:
        state["scores"]["player1"] += 1
        reset_ball(state, -1)

    # Check whether either player has won.
    for player, score in state["scores"].items():
        if score >= WINNING_SCORE:
            state["status"] = "finished"
            state["winner"] = player
            break

def update_game(state):
    """Run one complete game update."""

    if state["status"] != "playing":
        return

    update_ball(state)
    check_paddle_collision(state)
    check_score(state)
