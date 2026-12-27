// The "Lights On" ballpark: an original night stadium and city skyline, drawn in SVG for the exact size of the
// box it sits in, so nothing gets stretched or cut off. No real ballpark and no team logos.
const seeded = (s: number) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;

export type Tower = [x: number, y: number, size: number]; // x and y are shares of the width and height

/** hz = where the city meets the stands (share of the height); sc = size of the drawing. */
export function ballparkScene(W: number, H: number, hzShare: number, towers: Tower[], sc: number, id: string) {
  const hz = H * hzShare;
  const r = seeded(77);
  let s = "";
  for (let i = 0; i < Math.min(130, W / 11); i++) s += `<circle cx="${(r() * W).toFixed(0)}" cy="${(r() * hz * 0.75).toFixed(0)}" r="${(r() * 1.1 + 0.4).toFixed(1)}" fill="#fff" opacity="${(r() * 0.6 + 0.2).toFixed(2)}"/>`;

  const city = (color: string, min: number, max: number, width: number, windows: boolean) => {
    let o = "", x = -10;
    while (x < W) {
      const w = width * (0.6 + r() * 0.8), h = (min + r() * (max - min)) * sc, y = hz - h;
      o += `<rect x="${x.toFixed(0)}" y="${y.toFixed(0)}" width="${w.toFixed(0)}" height="${(h + 60 * sc).toFixed(0)}" fill="${color}"/>`;
      if (windows) for (let a = x + 5; a < x + w - 6; a += 8 * Math.max(1, sc)) for (let b = y + 8; b < hz - 4; b += 11 * Math.max(1, sc)) if (r() > 0.55) o += `<rect x="${a.toFixed(0)}" y="${b.toFixed(0)}" width="3.4" height="5" fill="${r() > 0.25 ? "#ffc58a" : "#8fb8ff"}" opacity="${(0.45 + r() * 0.5).toFixed(2)}"/>`;
      x += w + 2;
    }
    return o;
  };
  s += city("#12336e", 70, 150, 46 * sc, false);
  const tx = W * 0.5;
  const block = (w: number, h: number) => `<rect x="${tx - (w / 2) * sc}" y="${hz - h * sc}" width="${w * sc}" height="${h * sc}" fill="#1b4389"/><rect x="${tx - (w / 2) * sc}" y="${hz - h * sc}" width="${w * 0.3 * sc}" height="${h * sc}" fill="#2a5cb0"/>`;
  s += block(74, 120) + block(54, 176) + block(34, 214) + block(16, 234) + `<path d="M${tx - 3 * sc} ${hz - 232 * sc}L${tx} ${hz - 292 * sc}L${tx + 3 * sc} ${hz - 232 * sc}z" fill="#ff8a4d"/>`;
  s += city("#0a2352", 36, 104, 38 * sc, true);

  // Two curved decks with a crowd
  const d = 26 * sc, a = hz + 8 * sc, b = hz + 76 * sc;
  const deck = (y: number, c: string) => `<path d="M0 ${y - d}Q${W / 2} ${y + d} ${W} ${y - d}V${y + 60 * sc + d}H0z" fill="${c}"/>`;
  const colors = ["#ff5910", "#ffffff", "#5b93ee", "#1d55b5", "#ffb48a", "#cfdcf3"];
  const crowd = (y: number, h: number, n: number) => {
    let o = "";
    for (let i = 0; i < n; i++) {
      const x = r() * W, u = (x / W) * 2 - 1;
      const yy = y + d * (0.5 - 1.5 * u * u) + 10 * sc + r() * h;
      o += `<circle cx="${x.toFixed(0)}" cy="${yy.toFixed(0)}" r="${(2.2 * sc).toFixed(1)}" fill="${colors[(r() * 6) | 0]}" opacity=".8"/>`;
    }
    return o;
  };
  const people = Math.min(620, W * 0.55);
  s += deck(a, "#0d2b62") + crowd(a, 42 * sc, people) + `<path d="M0 ${a - d}Q${W / 2} ${a + d} ${W} ${a - d}" fill="none" stroke="#ff5910" stroke-width="${5 * sc}"/>`;
  s += deck(b, "#0a2250") + crowd(b, 48 * sc, people) + `<path d="M0 ${b - d}Q${W / 2} ${b + d} ${W} ${b - d}" fill="none" stroke="#fff" stroke-width="${3 * sc}"/>`;

  // Field
  const f = hz + 146 * sc;
  s += `<clipPath id="${id}f"><path d="M0 ${f - d}Q${W / 2} ${f + d} ${W} ${f - d}V${H}H0z"/></clipPath><g clip-path="url(#${id}f)"><rect width="${W}" height="${H}" fill="#17683a"/>`;
  for (let i = -9; i < 9; i += 2) s += `<path d="M${W / 2 + i * 16 * sc} ${f - d}L${W / 2 + i * 150 * sc} ${H + 90}H${W / 2 + (i + 1) * 150 * sc}L${W / 2 + (i + 1) * 16 * sc} ${f - d}z" fill="#1f7f48"/>`;
  s += `<path d="M0 ${f - d}Q${W / 2} ${f + d} ${W} ${f - d}v${20 * sc}Q${W / 2} ${f + d + 20 * sc} 0 ${f - d + 20 * sc}z" fill="#a8683c"/><ellipse cx="${W / 2}" cy="${H * 1.02}" rx="${W * 0.44}" ry="${Math.max(0, H - f) * 0.52}" fill="#b27546"/><ellipse cx="${W / 2}" cy="${H * 1.06}" rx="${W * 0.33}" ry="${Math.max(0, H - f) * 0.42}" fill="#1d7543"/></g>`;

  // Light towers, switched on one after another
  towers.forEach(([px, py, q], k) => {
    const x = W * px, y = H * py, w = 92 * q, h = 54 * q, l = x < W / 2 ? 1 : -1, dl = (0.35 + k * 0.38).toFixed(2);
    s += `<g class="lo-beam" style="animation-delay:${dl}s,5s"><path d="M${x - w / 2} ${y + h / 2}L${x + l * W * 0.62 - W * 0.3} ${H}H${x + l * W * 0.62 + W * 0.3}L${x + w / 2} ${y + h / 2}z" fill="url(#${id}b)"/><circle cx="${x}" cy="${y}" r="${130 * q}" fill="url(#${id}g)"/></g>`;
    s += `<path d="M${x - 7 * q} ${y}h${14 * q}l${5 * q} ${b - y}h${-24 * q}z" fill="#4a628e"/><path d="M${x - 7 * q} ${y}h${5 * q}l${-q} ${b - y}h${-9 * q}z" fill="#7f97c2"/><rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="${4 * q}" fill="#26395f"/>`;
    let off = "", on = "";
    for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) {
      const c = `<circle cx="${x - w / 2 + ((i + 0.5) * w) / 5}" cy="${y - h / 2 + ((j + 0.5) * h) / 3}" r="${7 * q}"/>`;
      off += c; on += c;
    }
    s += `<g fill="#3d5075">${off}</g><g class="lo-lamp" style="animation-delay:${dl}s" fill="#fffbe9">${on}</g>`;
  });

  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice" width="100%" height="100%" aria-hidden="true"><defs><linearGradient id="${id}s" x2="0" y2="1"><stop stop-color="#04102b"/><stop offset=".6" stop-color="#0c3277"/><stop offset="1" stop-color="#d9622d"/></linearGradient><linearGradient id="${id}b" x2="0" y2="1"><stop stop-color="#fff6d8" stop-opacity=".34"/><stop offset=".8" stop-color="#fff6d8" stop-opacity="0"/></linearGradient><radialGradient id="${id}g"><stop stop-color="#fffdf0" stop-opacity=".75"/><stop offset=".35" stop-color="#cfe0ff" stop-opacity=".28"/><stop offset="1" stop-color="#cfe0ff" stop-opacity="0"/></radialGradient></defs><rect width="${W}" height="${hz + 40 * sc}" fill="url(#${id}s)"/>${s}</svg>`;
}
