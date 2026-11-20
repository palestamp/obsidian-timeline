// Generates styles.css = embedded Computer Modern fonts + src.css.  Run: node build.js
const fs = require("fs");
const face = (file, weight, style) =>
  `@font-face{font-family:"MT CM";font-weight:${weight};font-style:${style};src:url(data:font/woff2;base64,${
    fs.readFileSync(`fonts/${file}`).toString("base64")}) format("woff2");}\n`;
fs.writeFileSync("styles.css",
  face("KaTeX_Main-Regular.woff2", "normal", "normal") +
  face("KaTeX_Main-Bold.woff2", "bold", "normal") +
  face("KaTeX_Main-Italic.woff2", "normal", "italic") +
  fs.readFileSync("src.css", "utf8"));
