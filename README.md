# Project Underlight

Working title: change `GAME_TITLE` in `packages/shared/src/content.ts` (the static `<title>` in `packages/client/index.html` is only the loading fallback).

An original 2.5D pixel action RPG for the browser. The city stays bright because it owes something to the dark below it.

```
npm install
npm run dev     # http://localhost:5199
npm test
npm run build
```

- `packages/shared`: all rules, with no DOM or rendering. `step(world, inputs, dt)` is the only thing that advances the world and it already accepts several players, so it can move to a room server.
- `packages/client`: canvas renderer, interface, input, sound. All art is drawn in code. `model.ts` turns small solid models into pixels from one fixed high angle; `cast.ts` (people and creatures) and `village.ts` (houses, props) are built on it. Every drawing function returns a canvas, so real sprites can replace them one at a time.

Balance lives in `content.ts` (classes, enemies, loot, guilds, Overdue odds) and `tree.ts` (the web).

Known gap: saves are in the browser, so closing the tab during an Overdue fight avoids the loss of worn gear. A server-side save fixes this.

## Dungeons
Four dungeons of three floors each, looping after floor 12 with tougher versions. `ROSTER` and `MASTER` in `content.ts` say who lives where; no creature is shared, and a test enforces it. Their models are in `cast.ts`. Floors hold crowds: weak `swarm` creatures around a few leaders.

## Difficulty
`npm run balance -- curve <class>` plays a simple bot through several floors with typical gear. Use it after changing any numbers. It is a rough guide: a person plays better than the bot.

## Trips, gates and people
- The shaft returns to `profile.floor`. Entering a floor raises it, falling at your deepest point lowers it by one. Each new entry makes a new map.
- `T` opens a gate home. The floor behind it is kept (and saved), and closes if you take the shaft instead.
- Items stay on the ground until picked up. Gold is collected automatically.
- `DEBTORS` in `content.ts`: three people held in the Ossuary and three in the Orchard, tied to each other through `echo` and `TIES`. The choice is stored in `profile.folk` and changes `makeCity`.
- `profile.grudge`: the Overdue that last took your gear, waiting on the same floor with it.

## Music
`music.ts` holds original pieces played live by synthesised instruments; there are no audio files. `play()` writes one step at a time, so the music can follow a `Mood`: which dungeon, how surrounded you are, how close an Overdue is, and whether you have freed or taken people. `conduct()` in `main.ts` picks the piece. `levels()` keeps their loudness even. Volume and mute are in Help (`M` mutes).

## Combat
- `Skill.chain` lists the blows of a basic attack in order. Each `Blow` replaces the skill's own numbers and names its pose. `comboT` starts the chain over after a pause.
- Shields: anyone with a Door Shield in the off hand can block (`Input.block`, right mouse). Only attacks from the front are stopped. `SHIELD` holds the numbers. `hurt()` needs a `from` position for an attack to be blockable; ground hazards have none on purpose.
- Ultimates that fall are `Burst`s placed by `drop()`. `Wave`s run along the ground, `air` is a leap and `blitz` is a chain of lightning steps.

## Interface
`hud.ts` draws the orbs, the statues (the gear screen figure of your class, cut from stone), the metal frames and a picture for every skill. CSS picks the frames up as `--frame` and `--plate`.

## Hosting
Every push to `main` runs the tests, builds and publishes to GitHub Pages (`.github/workflows/pages.yml`). Paths are relative, so it works from any folder. Saves live in the browser for each web address, so the hosted game and `localhost` have separate ones.

## Dungeon view
`turn.ts` shows dungeons at an angle, like the city's houses. Only the picture turns: the rules, maps and saves are unchanged, and `main.ts` turns movement and aim back. `V` switches to the straight view. `ANGLE` sets how far it turns.

## Touch
`touch.ts` turns thumbs into the same `Input` as the keyboard: a stick on the left, attack, three skills and the dash on the right. A tap picks the nearest enemy in sight, a drag aims. It switches on with the first touch and off with the first mouse click. `npm run dev:phone` serves the game to other devices on your Wi-Fi, on port 5198. Saves stay on each device.
