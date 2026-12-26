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

Balance lives in `content.ts` (classes, enemies, loot, guilds, Overdue odds) and `tree.ts` (the skill tree), `callings.ts` (three callings a class) and `prep.ts` (troubles and brews).

Known gap: saves are in the browser, so closing the tab during an Overdue fight avoids the loss of worn gear. A server-side save fixes this.

## Dungeons
Seven dungeons of three floors each, 21 places in all (`biomes.ts`), looping after floor 21 with tougher versions. Every floor has a warden in a sealed hall (`WARDENS`, `World.hold`), and the stairs stay shut until it is dead. `ROSTER` and `MASTER` in `content.ts` say who lives where; no creature is shared, and a test enforces it. Their models are in `cast.ts`. Floors hold crowds: weak `swarm` creatures around a few leaders.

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

## Who can use what
`CLASSES[...].trained` lists the weapons, off-hand items and armour weights of each class. `equip` refuses a weapon or off-hand item outside it. Armour of another weight fits but gives half its armour. Three in four hand-held drops suit the finder. `retrain` converts what an older character was wearing. A base item can carry `reach`, `element` and `text`; the monk's staffs use all three.

## Interface
`hud.ts` draws the orbs, the statues (the gear screen figure of your class, cut from stone), the metal frames and a picture for every skill. CSS picks the frames up as `--frame` and `--plate`.

## Hosting
Every push to `main` runs the tests, builds and publishes to GitHub Pages (`.github/workflows/pages.yml`). Paths are relative, so it works from any folder. Saves live in the browser for each web address, so the hosted game and `localhost` have separate ones.

## Dungeon floors
Each floor of `biomes.ts` has its own art. `looks.ts` holds the colours, `floors.ts` the ground, wall tops and wall faces, `props.ts` everything that stands or lies about, `air.ts` what moves (liquids under the floor, weather, eyes in the dark). `dungeon.ts` puts them together when a floor opens. `PLAN` in `map.ts` says how each floor is dug.

## Touch
`touch.ts` turns thumbs into the same `Input` as the keyboard: a stick on the left, attack, three skills and the dash on the right. A tap picks the nearest enemy in sight, a drag aims. It switches on with the first touch and off with the first mouse click. `npm run dev:phone` serves the game to other devices on your Wi-Fi, on port 5198. Saves stay on each device.

## Full screen
`screen.ts`. On touch, Begin and Continue ask for full screen, and a Full button brings it back after leaving. iPhone Safari does not allow it, so iPhones are shown the Home Screen steps. Home Screen copies on iPhone keep their own save.

## Front of the game
`index.html` holds the loading screen, so it shows before the code arrives; `curtain.ts` drives it and brings it back between floors. `menu.ts` has the main menu, its pages, the pause menu and the shared settings. `prefs.ts` keeps device settings. The leaderboard lists characters played on this device (`underlight.records.v1`). Friends and Shop are honest empty pages until there is a server. `ui.solo` decides whether menus stop the world: turn it off for online play.

## Characters and moving them
`store.ts` keeps up to eight characters, one storage entry each. A character moves as a gzipped code, alone or after the `#` of a link. `shared/transfer.ts` rebuilds it field by field and trusts nothing in it. That guards the page, not fairness: people can still edit their own saves, so online play must keep characters on the server.

## Playing together (test)
`npm run online` starts the game server on this computer, port 5210. Then choose Play together in the menu. It is hidden on the public site until there is a hosted server.
- `server/src/room.ts` runs one shared floor at 60 steps a second with the ordinary rules, and has no idea what a socket is, so tests drive it directly. `server/src/index.ts` adds connections, room codes and the clock.
- `shared/wire.ts` is what travels: six numbers per input one way, only what changed the other way, 20 times a second.
- `client/src/net.ts` moves your own character at once, replays anything the server has not confirmed, and shows everything else slightly late. `LAGS` holds the pretend distances.
- `shared/acts.ts` is every menu change you can make underground. Alone it runs on the spot; online it is sent as an order.
- Characters are copies and nothing is saved. Real online characters must live on the server.

### Going down
With a friend still standing, running out of life puts you on the ground (`Player.down`) instead of ending the run. `dead` is true as well, so every rule that ignores the fallen still does. A friend presses F beside you and keeps still for 3 seconds (`RESCUE` in `sim.ts`); a Wickpriest needs half that. The clock is 30 seconds, then 20, then 10 on the same floor, and it waits while somebody is helping. `die` decides between down and lost, `perish` is the loss itself. Alone, or beaten by a stranger, you are lost at once.
