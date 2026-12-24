// Run "node docs/update-source.js" after changing the game's code. It refreshes
// source.js, the copy of the code the guide shows when opened from disk.
// (Online, the guide reads the live files instead.)
const fs = require("fs"), path = require("path"), root = path.join(__dirname, "..");
const files = ["index.html", "css/style.css", "js/font.js", "js/core.js", "js/progress.js", "js/pig.js",
  "js/sky.js", "js/games.js", "js/game.js", "sw.js", "manifest.webmanifest"];
const out = {};
for (const f of files) out[f] = fs.readFileSync(path.join(root, f), "utf8").replace(/\r\n/g, "\n");
fs.writeFileSync(path.join(__dirname, "source.js"),
  "// Made by update-source.js. Don't edit.\nwindow.SOURCE = " + JSON.stringify(out, null, 1) + ";\n");
console.log("source.js updated: " + files.length + " files");
