# Crater Keep

**Artillery + Tower Defense + Roguelite**, in your browser.

A horde of scrap machines is marching on your Keep. You have one cannon, a pile of scrap and
a battlefield you can blow to pieces. Every shell digs a crater that the machines must climb out
of, your towers are *fired out of the cannon* to wherever you want them, and after every wave
you draft a new shell or relic, so no two runs play the same.

Everything you see is vector art drawn live on a canvas, and every sound is synthesised in the
browser. There are no image or audio files, no libraries and no build step.

## Play

Open `index.html` in any modern browser. That's it.

To put it online, turn on GitHub Pages for this repository (Settings → Pages → deploy from the
`main` branch, root folder) and share the link it gives you.

## Controls

| Input | What it does |
| --- | --- |
| Mouse | Aim. The further you point from the cannon, the harder it fires. Click or hold to fire. |
| `1`–`5` or mouse wheel | Choose a shell |
| `Q` `W` `E` `R` `T` | Load a tower pod, then fire it into place. Right-click or `Esc` cancels. |
| `Space` | Overdrive, once the meter is full |
| `X` | Recycle the tower under the cursor (or use the RECYCLE button) |
| `F` | Buy a repair |
| `H` | Buy another tower hardpoint |
| `Enter` | Call the next wave early for bonus scrap |
| `P` / `Esc` | Pause |
| `M` / `N` | Mute sound / music |

On a phone or tablet, play in landscape: drag to aim, let go to fire, and tap the buttons.

## How the three genres fit together

- **Artillery.** You aim every shot yourself. The dotted line shows the start of the arc with
  gravity and wind already worked in. Direct hits do extra damage and stagger an enemy that
  is pounding on the wall, shooting a flyer out of the sky is a *skeet*, and hitting an enemy
  you have already thrown into the air is a *juggle*.
- **Tower defense.** Scrap from wrecks pays for tower pods. A pod builds where it lands; land a
  second pod of the same kind on a tower to upgrade it (three levels). You start with three
  hardpoints, earn one for every boss and can buy more.
- **Roguelite.** Each run starts by choosing one of three special shells. After every wave you
  pick one of three cards: a new shell, a shell upgrade, a relic or supplies. Reroll or skip if
  nothing fits. Lose and you are back at wave 1 with a different draft, and the summary tells
  you what broke the wall and how to stop it next time.

The ground ties it together. Craters slow walkers, pool fire and flood in the rain; mounds
block the path; towers stand on whatever terrain you leave them. Some enemies leap, fly or
tunnel straight past your earthworks, so no single trick holds the wall for long.

## What's in the box

- **10 shells**: Mortar plus Driller, Earthmover, Cluster, Firepot, Frostbomb, Stormcaller,
  Skipper, Singularity and Skyfall Flare. Each of those nine specials has two upgrade levels.
- **5 towers**: Tesla Coil, Flak Nest, Cryo Vent, Kicker and Spotter.
- **10 enemy types**, from rank-and-file Clankers to shielded Rams, leaping Sappers, Gasbag
  bombers, tunnelling Burrowers, long-range Siege Crawlers and Brutes.
- **3 bosses** with weak points and breakable parts: the Grinder (wave 5), the Sky Barge
  (wave 10) and the Colossus (wave 15).
- **32 relics** that bend the rules: split shells, chain reactions, burning craters, twin
  barrels and more.
- **7 kinds of weather**, including gales, fog, low gravity, downpours and meteor showers.
- **3 difficulties** (Chill, Classic, Brutal) and an **Endless** mode once you break the siege.

## Tips

- Dig *in front of* the machines, not on top of them. A deep crater buys you time.
- Rams block anything that lands in front of their shield. Drop shells behind them.
- A Flak Nest shoots down bombs and shells as well as flyers.
- A Burrower has to come up for air. A blast on top of the moving marker digs it up early.
- Start shelling a Brute the moment it appears. If one does reach the wall, keep landing direct
  hits on it to hold back its swing.
- Calling a wave early pays scrap for every second you skip.

## Files

| Path | Contents |
| --- | --- |
| `index.html` | Page, HUD and menus |
| `css/style.css` | HUD and menu styling |
| `js/data.js` | All content: shells, enemies, towers, relics, weather and waves |
| `js/game.js` | Game state, rules and economy |
| `js/terrain.js` | The destructible ground |
| `js/shells.js`, `js/enemies.js`, `js/towers.js`, `js/bosses.js` | Things that move and fight |
| `js/art.js`, `js/art_enemies.js`, `js/icons.js`, `js/palette.js`, `js/particles.js`, `js/render.js` | Vector art, backdrops, effects and drawing |
| `js/audio.js` | Synthesised sound effects and music |
| `js/ui.js`, `js/main.js`, `js/util.js` | HUD logic, input, start-up and helpers |
