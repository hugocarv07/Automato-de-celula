const fs = require("fs");
const path = require("path");

const html = fs.readFileSync(path.join(__dirname, "automato-celular.html"), "utf8");
const classSrc = html.match(/class CellularAutomaton \{[\s\S]*?\n\}\n/)[0];
const patSrc = html.match(/const PATTERNS = \{[\s\S]*?\n\};/)[0];
const { CellularAutomaton, PATTERNS } = new Function(
  `${classSrc}\n${patSrc}\nreturn { CellularAutomaton, PATTERNS };`
)();

const ROWS = 50, COLS = 80, LIFE = { birth: [3], survival: [2, 3] };
let falhas = 0;
const check = (nome, ok, detalhe = "") => {
  console.log(`${ok ? "OK    " : "FALHOU"}  ${nome}${detalhe ? "  (" + detalhe + ")" : ""}`);
  if (!ok) falhas++;
};

const snapshot = (a) => Array.from(a.cells).join("");
const vivas = (a) => {
  const lista = [];
  for (let r = 0; r < a.rows; r++)
    for (let c = 0; c < a.cols; c++) if (a.get(r, c)) lista.push([r, c]);
  return lista;
};
const novo = (padrao, wrap, r0, c0) => {
  const a = new CellularAutomaton(ROWS, COLS, { ...LIFE, wrap });
  const p = PATTERNS[padrao];
  a.load(p, r0 ?? Math.floor((ROWS - p.length) / 2), c0 ?? Math.floor((COLS - p[0].length) / 2));
  return a;
};

function passoReferencia(g, wrap) {
  const R = g.length, C = g[0].length;
  return g.map((linha, r) => linha.map((v, c) => {
    let n = 0;
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue;
        let rr = r + dr, cc = c + dc;
        if (wrap) { rr = ((rr % R) + R) % R; cc = ((cc % C) + C) % C; }
        else if (rr < 0 || rr >= R || cc < 0 || cc >= C) continue;
        n += g[rr][cc];
      }
    }
    return v ? (n === 2 || n === 3 ? 1 : 0) : (n === 3 ? 1 : 0);
  }));
}

let iguais = 0, total = 0;
for (const wrap of [true, false]) {
  for (let t = 0; t < 20; t++) {
    const a = new CellularAutomaton(ROWS, COLS, { ...LIFE, wrap });
    a.randomize(0.25);
    let g = [];
    for (let r = 0; r < ROWS; r++) { g.push([]); for (let c = 0; c < COLS; c++) g[r].push(a.get(r, c)); }
    let igual = true;
    for (let k = 0; k < 100 && igual; k++) {
      a.step();
      g = passoReferencia(g, wrap);
      for (let r = 0; r < ROWS && igual; r++)
        for (let c = 0; c < COLS; c++) if (a.get(r, c) !== g[r][c]) { igual = false; break; }
    }
    total++; if (igual) iguais++;
  }
}
check("Referência independente: 40 grades aleatórias, 100 gerações", iguais === total, `${iguais} de ${total} idênticas`);

let a = novo("block", false);
let inicial = snapshot(a);
a.step();
check("Bloco igual após 1 geração", snapshot(a) === inicial);

a = novo("blinker", false);
inicial = snapshot(a);
a.step(); const g1 = snapshot(a);
a.step();
check("Blinker muda na geração 1 e volta na 2", g1 !== inicial && snapshot(a) === inicial);

a = novo("glider", false);
const antes = vivas(a).map(([r, c]) => [r + 1, c + 1]).sort();
for (let i = 0; i < 4; i++) a.step();
check("Planador deslocado em (+1,+1) após 4 gerações",
  a.population() === 5 && JSON.stringify(vivas(a).sort()) === JSON.stringify(antes));

a = novo("glider", true);
inicial = snapshot(a);
let em800 = null;
for (let i = 1; i <= 1600; i++) { a.step(); if (i === 800) em800 = snapshot(a); }
check("Planador toroidal volta à posição inicial na geração 1600",
  snapshot(a) === inicial && em800 !== inicial);

a = novo("gun", false, 4, 4);
const pop = [a.population()];
for (let g = 1; g <= 120; g++) { a.step(); if (g % 30 === 0) pop.push(a.population()); }
check("Canhão de Gosper: população 36, 41, 46, 51, 56 nas gerações 0, 30, 60, 90, 120",
  pop.join(",") === "36,41,46,51,56", pop.join(" -> "));

a = novo("rpent", false);
const obs = [`g0:${a.population()}`];
for (let g = 1; g <= 200; g++) { a.step(); if ([1, 10, 50, 100, 200].includes(g)) obs.push(`g${g}:${a.population()}`); }
console.log("Observação, pentominó R:", obs.join("  "));

console.log(falhas === 0 ? "\nTodos os testes passaram." : `\n${falhas} teste(s) falharam.`);
process.exit(falhas === 0 ? 0 : 1);
