const fs = require("fs");
const path = require("path");

const publicDir = path.join(__dirname, "..", "public");

const ADSENSE_CLIENT =
  '<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-4445019123373027"\n     crossorigin="anonymous"></script>';

const ADSENSE_SCRIPT_TAG =
  /<script async src="https:\/\/pagead2\.googlesyndication\.com\/pagead\/js\/adsbygoogle\.js\?client=[^"]+"\s*\n?\s*crossorigin="anonymous"><\/script>\s*/g;

const files = fs
  .readdirSync(publicDir)
  .filter((f) => f.endsWith(".html") && f !== "googled4b8223217de975e.html");

function uniqueAdUnits(html) {
  // Split into segments around ad units by finding each ins block + its push script
  // Simpler approach: track slots seen; remove later ins+push pairs for same slot
  const seen = new Set();
  // Match comment banner + ins ... slot ... + following push script
  const unitPattern =
    /(?:<!-- banner -->\s*)?<ins class="adsbygoogle"[\s\S]*?data-ad-slot="(\d+)"[\s\S]*?<\/ins>\s*<script>\s*\(adsbygoogle = window\.adsbygoogle \|\| \[\]\)\.push\(\{\}\);\s*<\/script>\s*/g;

  return html.replace(unitPattern, (match, slot) => {
    if (seen.has(slot)) return "";
    seen.add(slot);
    return match;
  });
}

function ensureFavicon(html) {
  if (html.includes('rel="icon"')) return html;
  const link =
    '<link rel="icon" href="images/logo.png" type="image/png">\n';
  if (html.includes("</title>")) {
    return html.replace("</title>", `</title>\n${link.trimEnd()}`);
  }
  return html;
}

function ensureDescription(html) {
  if (html.includes('name="description"')) return html;
  const desc =
    '<meta name="description" content="Ritsan Enterprises provides Android apps, Windows software and modern business websites.">\n';
  if (html.includes('name="viewport"')) {
    return html.replace(/(<meta name="viewport"[^>]*>\n?)/, `$1${desc}`);
  }
  return html;
}

function ensureScriptJs(html) {
  if (html.includes('src="js/script.js"')) return html;
  const tag = '<script src="js/script.js"></script>\n';
  if (html.includes("</body>")) {
    return html.replace("</body>", `${tag}</body>`);
  }
  return html;
}

function fixStrayGt(html) {
  return html.replace("</a>>", "</a>");
}

function addAltToLogo(html) {
  return html.replace(/<img src="images\/logo\.png">/g, '<img src="images/logo.png" alt="Ritsan Logo">');
}

function addAltToContentImages(html) {
  // Add generic alt to content images missing it
  return html.replace(
    /<img src="images\/(?!logo\.png)([a-zA-Z0-9._-]+)"(?![^>]*alt=)/g,
    '<img src="images/$1" alt="Ritsan Enterprises"'
  );
}

function dedupeAdsenseLoads(html) {
  let first = true;
  return html.replace(ADSENSE_SCRIPT_TAG, () => {
    if (first) {
      first = false;
      return ADSENSE_CLIENT + "\n";
    }
    return "";
  });
}

let changed = [];
for (const file of files) {
  const full = path.join(publicDir, file);
  let html = fs.readFileSync(full, "utf8");
  const original = html;

  html = html.replace(/\r\n/g, "\n");
  html = fixStrayGt(html);
  html = dedupeAdsenseLoads(html);
  html = uniqueAdUnits(html);
  html = ensureFavicon(html);
  html = ensureDescription(html);
  html = ensureScriptJs(html);
  html = addAltToLogo(html);
  html = addAltToContentImages(html);

  // Collapse excessive blank lines
  html = html.replace(/\n{3,}/g, "\n\n");

  if (html !== original.replace(/\r\n/g, "\n") || original.includes("\r\n")) {
    fs.writeFileSync(full, html);
    changed.push(file);
  }
}

console.log("Updated:", changed.join(", "));

// Normalize other text files to LF
for (const rel of ["../server.js", "../package.json", "../public/js/script.js", "../public/css/style.css"]) {
  const full = path.join(__dirname, rel);
  if (!fs.existsSync(full)) continue;
  const buf = fs.readFileSync(full, "utf8");
  const lf = buf.replace(/\r\n/g, "\n");
  if (lf !== buf) {
    fs.writeFileSync(full, lf);
    console.log("LF:", path.basename(full));
  }
}
