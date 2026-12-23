# style.json, field by field

`analyze.mjs` fills it with measurements. Correct it with your eyes.

| Field | Meaning | How to decide |
|---|---|---|
| `colors.bg`, `bg2` | background and second surface (cards, gradient) | the measured `bg` is the most common colour. If footage covers the frame, choose the graphic colour instead |
| `colors.text` | normal text | must read clearly on `bg` |
| `colors.accent`, `accent2` | the colour that points at things | check the sheet: skin and sky are not accents |
| `font.family`, `weight` | main font | match the feeling: heavy, thin, rounded, classic. Cairo Black is included. Any font installed on the computer works by name |
| `font.files` | font files | put a file in the project folder: `{ "family": "X", "weight": 700, "file": "assets/x.ttf" }`. Only fonts the user may use |
| `look.background` | `solid` `gradient` `glow` `grid` `dots` `paper` `rays` | |
| `look.glow` | 0 none, 0.5 soft, 1 strong | flat and paper styles are 0 |
| `look.grain` | 0 to 0.12 | |
| `look.radius`, `stroke` | corner size, outline of cards | comic and brutalist styles: radius 0 to 8, stroke 6 to 10 |
| `motion.speed` | 0.7 calm, 1 normal, 1.4 fast | |
| `motion.spring` | 0 no bounce, 0.5 lively, 0.9 playful | luxury and news are near 0.1 |
| `motion.camera` | slow push inside scenes, 0 to 1 | |
| `pace.shot` | typical scene length in seconds | |
| `pace.transition` | `cut` `flash` `whip` `zoom` `fade` `wipe` `push` `circle` `glitch` | look at `transition_*.jpg` |
| `pace.bpm` | music speed | an estimate. Speech over the music makes it unreliable |
| `captions.style` | `highlight` box on the spoken word, `word` words appear, `box` dark plate, `plain` still text, `color` spoken word coloured | |
| `captions.y` | 0 top, 1 bottom | copy the reference, stay above 0.82 on reels |
| `captions.size`, `words`, `color`, `outline`, `upper` | size at 1080 wide, words per caption, look | `outline: "none"` removes the outline |

## Reading `report.json`
- `shotLength.median` tells the rhythm better than the average.
- `transitions`: `cut` clean, `flash` white, `fade` through black, `move` fast movement into the cut.
- `motion` under 1.5 is calm, over 6 is wild. `stillPercent` is how often nothing moves.
- `cutsWithSoundPercent` tells how closely the sound follows the picture.
- Filmed scenes with fast movement can count as extra cuts. Trust the sheet.
