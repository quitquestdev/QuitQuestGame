# Game-development skills pass

A review of Quit Quest against a public collection of game-development agent
skills (gamedev-skills/awesome-gamedev-agent-skills, Apache-2.0). The skills
were read as reference material only: nothing from the collection is copied
into this repository, installed, or run.

The game has no game engine (Next.js and React, no Phaser, PixiJS or
three.js), so only the engine-neutral discipline, genre and workflow skills
applied.

## What each skill found, and what changed

| Skill | Finding | Change |
|---|---|---|
| save-systems | Progress was one unversioned JSON blob. An unreadable save was replaced by a blank one at the next autosave. The only migration lived inline in the load effect. | `lib/save/saveGame.js`: integer save version, step-by-step migrations, validation, refusal of newer saves, a backup of the last good save, and unreadable saves kept aside. The player is told what happened. Fixture saves per version in `tests/fixtures/saves/`. |
| input-systems | Abilities could only be tapped. A tap that landed a beat before the turn opened hit a disabled button and was lost. | Named actions with key bindings as data (physical keys, so AZERTY works), and a 300 ms buffer for early presses and taps. One press fires one action; the buffer clears on panels, the end of a battle and Leave. |
| game-feel | Already in good shape: event-driven hit-stop, shake, squash and particles, Reduced Effects, and no rapid flashing. The gap was a single on/off for shake. | A Screen shake setting (Full, Gentle, Off). Gentle uses whole-pixel keyframes so pixel art stays crisp. |
| audio-design | Every clip played at a fixed level straight to the output. There was no volume control and no variation on repeated hits. | Buses (sfx, ui) under one master gain, a volume slider with a squared curve (0 is silence), pitch and level variation on hits, and a test that every sound file peaks at or below -1 dBFS. |
| rpg | Battle numbers were checked only for "winnable at levels 1, 3 and 5". | `scripts/balance/simulate.js` (`npm run balance`) plays every enemy at every knight level and class through the real engine with two scripted players. `tests/balance.test.js` holds the targets. |
| game-ui-ux | Layouts already work at 320 px and at large text sizes, and the HUD is event-driven. | The new save notice and settings follow the same rules (checked at 320 px). |
| game-docs | Design notes live in `docs/BATTLE_DESIGN.md` and the README. | This file, plus README sections on saves, input, and the feel and sound settings. |

Skipped as not relevant to this game: performance work (the map already
preloads when idle and the battle has a particle cap), procedural
generation, level design, camera, physics and every engine-specific skill.
The collection's helper scripts were not run.

## Balance findings for a design decision

The balance table (`npm run balance`) puts every fight inside the design
target of one to three minutes. The boss runs 2.3 to 3.2 minutes and needs
more than Strike; a player who reads the telegraph beats every enemy. The
numbers were not changed. Two observations are worth a decision:

1. **Levelling up does not show in battle.** Enemies scale with the knight
   (+30 % health and +18 % damage per level), so a fight at level 5 plays
   almost exactly like one at level 1. The share of health the knight has
   left is about the same at every level. This matches the tuning comment
   ("fights keep their length"), but the RPG skill flags it as a common cause
   of "progression feels pointless". One option is to scale enemy damage a
   little less than knight health, so higher levels end fights with visibly
   more health left while fight length stays the same.
2. **Class barely matters outside Breathe.** Warrior, Mage and Rogue differ
   only in the Breathe multiplier (3, 2.7 and 2.4), so most fights are
   identical across classes and the Rogue is slightly slower against the
   Stress Demon. That is fine if classes are meant to be cosmetic; otherwise
   each class could lean on a different ability.

## How to check it

- `npm test`: saves (fixtures, round trip, truncation, newer saves, quota),
  input (key map, ignored keys, buffer window), sound (curve, buses,
  variation, file peaks), balance (targets for every fight).
- `npm run balance`: the full table.
- By hand: tap an ability just as "Your move" appears, try the number keys on
  a laptop, switch Screen shake to Gentle and Off, and move the volume
  slider with sound on.
