# BOTTOM: The Game

A chaotic 2D side-scrolling platformer inspired by the cult BBC comedy **"Bottom"** (1991-1995) starring Rik Mayall and Adrian Edmondson.

Play as **Richie** — the scheming, aggressive, permanently-sneering one — with **Eddie** as your dim-witted, chaos-causing sidekick.

## Levels

Each level is based on a classic episode:

| Level | Episode | Gameplay |
|-------|---------|----------|
| **GAS** | "Gas" | Turn 3 gas valves before the flat explodes. Dodge gas clouds. Eddie keeps striking matches. |
| **APOCALYPSE** | "Apocalypse" (NYE 1999) | Collect 6 supplies and reach the barricade before midnight. Dodge falling debris. |
| **DOUGH** | "Dough" | Run a counterfeit money operation. Cook chemical batches at printing stations before the police raid. Dodge chemical spills from Eddie's mistakes. |
| **HALLOWEEN** | "Halloween" | Richie dresses as the **Red Devil**. Collect treats while ghosts raise your **PANIC meter**. Fill it and... the devil goes **brown**. |

## Controls

### Desktop

| Key | Action |
|-----|--------|
| `←` `→` / `A` `D` | Move |
| `↑` / `W` / `Space` | Jump |
| `E` / `Shift` | Special ability / Interact |
| `Esc` / `P` | Pause |

### Mobile / Touch

- **◀ ▶** buttons (bottom-left) — move (slide between them works)
- **JUMP** button (bottom-right) — jump
- **E** button (bottom-right) — ability / interact (hold for valves, print stations)
- **II** button (top-right) — pause
- **Tap menu item once** to highlight, **tap again** to confirm
- **Haptic feedback** on button presses (Android)
- **Portrait mode** shows a rotate-device warning and pauses the game
- Best played in **landscape** orientation

## Abilities

- **FAST HANDS** (Gas): Double valve-turning speed
- **PANIC SPRINT** (Apocalypse): Burst of speed
- **FAST FINGERS** (Dough): Instantly complete nearby printing stations
- **DEVILISH ROAR** (Halloween): Scare away ghosts, reduce panic meter

## Running the Game

Just open `index.html` in any modern browser. No build step, no dependencies.

Or serve it locally:

```bash
python3 -m http.server 8000
# Then open http://localhost:8000
```

## Tech

- Pure HTML5 Canvas + JavaScript (ES6)
- Programmatic pixel art (no image assets)
- Web Audio API synthesized sound effects
- Full mobile touch controls with on-screen buttons
- Single-page, zero-dependency

---

*Inspired by "Bottom" written by Rik Mayall & Adrian Edmondson. This is a non-commercial fan tribute.*
