# Tamaporkchi

> **Inspired by [M5PORKCHOP](https://github.com/0ct0sec/M5PORKCHOP), created by
> [0ct0sec](https://github.com/0ct0sec).** The pig, its animations and most of its lines are their
> work. [More about the project below.](#inspired-by-m5porkchop)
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
- **PLAY** has three games. All of them win truffles, which buy better food.
  - **Truffle hunt:** drag or use the arrow keys. Catch truffles (1) and `$` (5), dodge `X` (-3).
  - **Warhog run:** tap or press space to jump over the antennas.
  - **Spectrum:** tap or press space when the signal is between the brackets.
- **Tap the pig** to pet it.
- It grows from piglet to shoat after 1 day, and to hog after 3 days.
- **The weather follows its mood:** clear when it's happy, clouds and rain when it isn't, storms when it's miserable.
- **The rank bar** opens your rank, three daily demands and the trophies. There are 50 levels with the original
  M5PORKCHOP ranks. Levels unlock themes. Rank and trophies are yours: they survive a pig's death.
- **A fruit tree** grows during the first day, then ripens a free apple every 3 hours. Tap it to pick them.
- Some things are left for you to find. One of them may be a barn.
- **MENU** has the CYD themes and pig colours, sound, renaming and backup codes.
- Keyboard: `1`-`6` for the buttons, `P` to pet.

Time passes while the game is closed, but slower, and the pig can't die while you're away.
It can die if you neglect it while playing.

## Saving

The pig is saved in the browser's local storage, so each browser and device has its own.
Clearing site data deletes it. Use MENU > EXPORT / IMPORT to back it up or move it,
including from the local file to the hosted version.

## Privacy

- The pig, rank and settings are saved only in your browser. There are no accounts, ads, cookies, trackers or
  outside files, and a Content Security Policy stops the page from connecting to any other site.
- The website is hosted by GitHub, which can log visits, including IP addresses, like any web host. See
  [GitHub's privacy statement](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement).
- Backup codes aren't encrypted. They hold the pig's name, dates and progress.
- MENU > DELETE ALL DATA erases everything the game saved in that browser.

## Host on GitHub Pages

Push the contents of this folder to a repository, then in Settings > Pages choose
"Deploy from a branch", your branch and `/ (root)`. Once hosted, it can be added to a
phone's home screen and works offline after the first visit.

If you add or rename files, update the `FILES` list in `sw.js`.

## How the code works

The [interactive guide](https://aw49qa2v3rxmqd.github.io/Tamaporkchi/docs/) explains the game feature by feature:
click one to get a plain explanation, a live demo and the real code. It's also in this repo: open `docs/index.html`.

After changing the game's code, run `node docs/update-source.js` to refresh the code shown in the local guide.
The online guide always shows the current files.

## Files

| File | What it does |
| --- | --- |
| `js/core.js` | Game rules (needs, growth, food, saves) |
| `js/progress.js` | Ranks, daily demands, trophies, theme unlocks |
| `js/pig.js` | Pig and grass drawing |
| `js/sky.js` | Weather, fruit tree and visitors |
| `js/games.js` | The three mini-games |
| `js/game.js` | Buttons, input, sound, saving |
| `js/font.js` | The 5x7 font the pig is made of |
| `docs/` | The interactive guide to the code |
| `sw.js`, `manifest.webmanifest` | Offline copy and install support when hosted |

## Inspired by M5PORKCHOP

Tamaporkchi would not exist without **[M5PORKCHOP](https://github.com/0ct0sec/M5PORKCHOP)**, a project
created by **[0ct0sec](https://github.com/0ct0sec)**.

### What is it?

In its own words: *"A Wi-Fi packet sniffer with an RPG inside, for M5Stack Cardputer and Cardputer ADV."*

It is open source firmware that turns the Cardputer, a pocket-sized ESP32-S3 computer with a keyboard and a
small screen, into a learning tool for Wi-Fi security research. An ASCII pig lives on the screen and
reacts to everything you do. It follows in the footsteps of
[pwnagotchi](https://github.com/evilsocket/pwnagotchi), which its README credits as "the original".

### The tool

| Mode | What it does |
| --- | --- |
| **OINK MODE** | Actively hunts Wi-Fi handshakes and PMKIDs for security testing |
| **DO NO HAM** | Listens only and transmits nothing |
| **SGT WARHOG** | Maps networks with GPS while you move (wardriving), with WiGLE export |
| **HOG ON SPECTRUM** | Shows a live view of the radio spectrum |
| **PIGGY BLUES** | Sends Bluetooth LE notification spam |
| **BACON** | Broadcasts fake Wi-Fi beacons |
| **FILE XFER** | Manages the SD card's files from a web page |

An optional ESP32-C5 add-on board gives the pig 5 GHz as well as 2.4 GHz.

### The pig

- **Moods:** its happiness goes up with captures, new networks and distance travelled, and down with
  boredom, a low battery or a lost GPS signal. Seven faces show how it feels.
- **Animations:** it blinks, sniffs, wiggles its ears, walks, jumps and pounces, on grass that moves with it.
- **Weather:** the sky follows its mood, from clear to a full thunderstorm. Stars come out at night.
- **RPG:** there are 50 levels, ranks from *SH0AT* to *B4C0NM4NC3R*, dozens of achievements, and three new
  challenges at every boot.

It is all written like an old hacker zine, with a very opinionated pig and a horse that may be a barn.
The [original README](https://github.com/0ct0sec/M5PORKCHOP#readme) is worth reading for that alone.

> M5PORKCHOP is for educational and authorized use only: use it on your own systems or with explicit
> written permission. Some modes transmit and can disrupt nearby devices.

### What Tamaporkchi takes from it

The pig's faces, body, grass, animations, themes, rank names and most of its phrases, plus the ideas for
the mood weather, daily demands, trophies and fruit tree. They were adapted from the
version for the ESP32 "Cheap Yellow Display" (CYD),
[Porkchop-cyd-Port](https://github.com/Xombi3/Porkchop-cyd-Port) by xom.

**None of the Wi-Fi or Bluetooth features are here.** Tamaporkchi is only a virtual pet: it doesn't scan,
capture or send anything. The tamagotchi part (feeding, washing, sleeping, growing up, the mini-games)
was made for this game. It is a fan project, not an official part of M5PORKCHOP.

**If you like the pig, go and star [the original](https://github.com/0ct0sec/M5PORKCHOP), or
[buy 0ct0sec a coffee](https://buymeacoffee.com/0ct0).**

## Credits

- **Original project and pig:** [M5PORKCHOP](https://github.com/0ct0sec/M5PORKCHOP) by
  [0ct0sec](https://github.com/0ct0sec) (MIT, see `PORKCHOP-LICENSE.txt`)
- **CYD port:** [Porkchop-cyd-Port](https://github.com/Xombi3/Porkchop-cyd-Port) by xom
- **Font:** Adafruit GFX 5x7 (BSD, see `FONT-LICENSE.txt`)
- **Code:** Claude AI, vibe coded with a human
