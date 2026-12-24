# Clawdagotchi

> **Credit where it's due:** the pig was created by [0ct0sec](https://github.com/0ct0sec), maker of
> [M5PORKCHOP](https://github.com/0ct0sec/M5PORKCHOP). The art, the animations and most of its
> lines come from there. Go give the original some love.
>
> **This game is vibe coded:** the code was written by Claude AI (Anthropic's Claude Code), from
> a human's ideas, directions and feedback. Expect the odd quirk.

An offline tamagotchi starring the ASCII pig from the CYD Porkchop project.
Plain HTML, CSS and JavaScript: no build step, no dependencies, no network calls.

      ^  ^
     (^ 00)
    z(    )

## Play

Open `index.html` in a browser, on a computer or a phone.

- **FEED / WASH / SCOOP / SLEEP / MEDS** keep the five stats up. Highlighted buttons need attention.
- **PLAY** is a 30 second truffle hunt: drag, or use the arrow keys. Catch truffles (1) and `$` (5), dodge `X` (-3).
  Every 3 points earn a truffle, which buys better food.
- **Tap the pig** to pet it.
- It grows from piglet to shoat after 1 day, and to hog after 3 days.
- **MENU** has the CYD themes and pig colours, sound, renaming and backup codes.
- Keyboard: `1`-`6` for the buttons, `P` to pet.

Time passes while the game is closed, but slower, and the pig can't die while you're away.
It can die if you neglect it while playing.

## Saving

The pig is saved in the browser's local storage, so each browser and device has its own.
Clearing site data deletes it. Use MENU > EXPORT / IMPORT to back it up or move it,
including from the local file to the hosted version.

## Host on GitHub Pages

Push the contents of this folder to a repository, then in Settings > Pages choose
"Deploy from a branch", your branch and `/ (root)`. Once hosted, it can be added to a
phone's home screen and works offline after the first visit.

If you add or rename files, update the `FILES` list in `sw.js`.

## Files

| File | What it does |
| --- | --- |
| `js/core.js` | Game rules (needs, growth, food, saves) |
| `js/pig.js` | Pig, scenery and truffle hunt drawing |
| `js/game.js` | Buttons, input, sound, saving |
| `js/font.js` | The 5x7 font the pig is made of |
| `sw.js`, `manifest.webmanifest` | Offline copy and install support when hosted |

## Credits

Pig art, animations and phrases come from
[M5PORKCHOP](https://github.com/0ct0sec/M5PORKCHOP) by 0ct0sec (MIT, see `PORKCHOP-LICENSE.txt`),
by way of the CYD port. The font is from Adafruit GFX (BSD, see `FONT-LICENSE.txt`).
