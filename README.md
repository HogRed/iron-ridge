# Iron Ridge: A Cowboy's Guide to Machine Learning

A browser-based pixel-art Western game that teaches fundamental machine learning concepts through interactive mini-games. No installs, no dependencies — just open and play.

## Why This Exists

Machine learning concepts like clustering, neural networks, and gradient descent can feel abstract and intimidating. Iron Ridge turns them into hands-on challenges set in a whimsical Old West world. Students learn by doing — sorting ore with K-Means, training a horse with reinforcement learning, or navigating a canyon with gradient descent — before ever seeing a line of math.

## What Students Learn

| Mini-Game | ML Concept | What Happens |
|-----------|-----------|--------------|
| Sort the Ore | **K-Means Clustering** | Drag centroids to group data points, then watch the algorithm iterate |
| Card Prediction | **Decision Trees** | Discover a hidden classification rule through yes/no splits |
| Wanted Posters | **Classification** | Classify outlaws as bandits or con artists using observable features |
| Train the Horse | **Reinforcement Learning** | Watch a Q-learning agent learn to navigate a grid, avoiding a hazard |
| Fix the Telegraph | **Neural Networks** | Adjust weights and bias of a perceptron to match logic gates |
| Find the Valley | **Gradient Descent** | Navigate a heightmap to find the global minimum without getting trapped |

Each mini-game ends with a plain-English explanation of the algorithm, connecting the game mechanic to the real ML concept.

## Play It Now

**Option 1: Open directly**
Download or clone this repo and open `index.html` in any modern browser.

**Option 2: Local server**
```bash
npx http-server -p 8080 -c-1
```
Then visit `http://localhost:8080`

## Controls

- **Arrow Keys / WASD** — Move
- **Space / Enter** — Interact, advance dialogue
- **M** — Toggle music
- **Escape** — Skip intro / exit

## Tech Stack

- Vanilla JavaScript (ES5 compatible, no build step)
- HTML5 Canvas for rendering
- Web Audio API for procedural chiptune soundtrack
- 16-color pixel art palette, all sprites rendered programmatically
- **Zero external dependencies**

Total codebase: ~4,000 lines across 4 files.

## For Educators

This game is designed to be a **first touchpoint** with ML concepts — ideal for:
- High school CS or data science classes
- University intro-to-AI courses
- Workshop icebreakers
- Self-directed learning

Students walk away understanding *what* these algorithms do and *why* they work, building intuition before formal study. The game takes 15-20 minutes to complete.

## License

MIT
