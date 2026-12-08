import "./style.css";
import { type Card, RANKS, SUITS, calculateEquity } from "./equity";

type Stage = "INIT" | "FLOP" | "TURN" | "RIVER";

let deck: Card[] = [];
let board: Card[] = [];
let heroHand: Card[] = [];
let heroLabelText = "Sin seleccionar";
let stage: Stage = "INIT";

// Referencias DOM
const boardEl = document.getElementById("board") as HTMLDivElement;
const heroCardsEl = document.getElementById("hero-cards") as HTMLDivElement;
const heroLabelEl = document.getElementById("hero-label") as HTMLDivElement;
const equityValueEl = document.getElementById(
  "equity-value",
) as HTMLSpanElement;
const stageLabel = document.getElementById(
  "stage-label",
) as HTMLParagraphElement;

const btnFlop = document.getElementById("btn-flop") as HTMLButtonElement;
const btnTurn = document.getElementById("btn-turn") as HTMLButtonElement;
const btnRiver = document.getElementById("btn-river") as HTMLButtonElement;
const btnReset = document.getElementById("btn-reset") as HTMLButtonElement;

const modal = document.getElementById("matrix-modal") as HTMLDivElement;
const btnOpenMatrix = document.getElementById(
  "btn-open-matrix",
) as HTMLButtonElement;
const btnCloseMatrix = document.getElementById(
  "btn-close-matrix",
) as HTMLButtonElement;
const matrixEl = document.getElementById("hand-matrix") as HTMLDivElement;

function buildFullDeck(): Card[] {
  const full: Card[] = [];
  SUITS.forEach((s, suitIndex) => {
    RANKS.forEach((r, idx) => {
      // rankIndex: A=12, K=11 ... 2=0
      full.push({
        rank: r,
        suit: s.name,
        symbol: s.symbol,
        rankIndex: 12 - idx,
        suitIndex,
      });
    });
  });
  return full;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function isCardUsed(card: Card, list: Card[]): boolean {
  return list.some((c) => c.rank === card.rank && c.suit === card.suit);
}

function rebuildRemainingDeck(): void {
  const used = [...board, ...heroHand];
  deck = shuffle(buildFullDeck().filter((c) => !isCardUsed(c, used)));
}

// Selección de mano desde la matriz 13x13
function selectHeroCombo(
  r1: string,
  r2: string,
  type: "pair" | "suited" | "offsuit",
): void {
  const available = shuffle(
    buildFullDeck().filter((c) => !isCardUsed(c, board)),
  );
  let picked: Card[] = [];

  if (type === "pair") {
    const matches = available.filter((c) => c.rank === r1);
    if (matches.length >= 2) picked = [matches[0], matches[1]];
  } else if (type === "suited") {
    for (const s of shuffle(SUITS)) {
      const c1 = available.find((c) => c.rank === r1 && c.suit === s.name);
      const c2 = available.find((c) => c.rank === r2 && c.suit === s.name);
      if (c1 && c2) {
        picked = [c1, c2];
        break;
      }
    }
  } else {
    const c1List = available.filter((c) => c.rank === r1);
    const c2List = available.filter((c) => c.rank === r2);
    outer: for (const c1 of c1List) {
      for (const c2 of c2List) {
        if (c1.suit !== c2.suit) {
          picked = [c1, c2];
          break outer;
        }
      }
    }
  }

  if (picked.length !== 2) {
    alert(
      "No hay combinaciones disponibles para esa mano con el board actual.",
    );
    return;
  }

  heroHand = picked;
  heroLabelText =
    type === "pair"
      ? `${r1}${r2}`
      : `${r1}${r2}${type === "suited" ? "s" : "o"}`;
  rebuildRemainingDeck();
  modal.classList.add("hidden");
  render();
}

// Construir la tabla 13x13 una sola vez
function buildMatrix(): void {
  matrixEl.innerHTML = "";
  for (let row = 0; row < 13; row++) {
    for (let col = 0; col < 13; col++) {
      const btn = document.createElement("button");
      const rRow = RANKS[row];
      const rCol = RANKS[col];

      let label = "";
      let type: "pair" | "suited" | "offsuit";

      if (row === col) {
        label = `${rRow}${rCol}`;
        type = "pair";
        btn.className = "matrix-cell cell-pair";
      } else if (col > row) {
        label = `${rRow}${rCol}s`;
        type = "suited";
        btn.className = "matrix-cell cell-suited";
      } else {
        label = `${rCol}${rRow}o`;
        type = "offsuit";
        btn.className = "matrix-cell cell-offsuit";
      }

      btn.textContent = label;
      btn.addEventListener("click", () => {
        const high = row <= col ? rRow : rCol;
        const low = row <= col ? rCol : rRow;
        selectHeroCombo(high, low, type);
      });

      matrixEl.appendChild(btn);
    }
  }
}

// Acciones de calles
function dealFlop(): void {
  rebuildRemainingDeck();
  board = [deck.pop()!, deck.pop()!, deck.pop()!];
  stage = "FLOP";
  render();
}

function dealTurn(): void {
  if (stage !== "FLOP") return;
  board.push(deck.pop()!);
  stage = "TURN";
  render();
}

function dealRiver(): void {
  if (stage !== "TURN") return;
  board.push(deck.pop()!);
  stage = "RIVER";
  render();
}

function resetAll(): void {
  board = [];
  heroHand = [];
  heroLabelText = "Sin seleccionar";
  stage = "INIT";
  rebuildRemainingDeck();
  render();
}

function renderCardSlot(card?: Card): HTMLDivElement {
  const slot = document.createElement("div");
  if (card) {
    slot.className = `card-slot dealt suit-${card.suit}`;
    slot.innerHTML = `
      <span class="card-rank">${card.rank}</span>
      <span class="card-suit">${card.symbol}</span>
    `;
  } else {
    slot.className = "card-slot";
  }
  return slot;
}

function render(): void {
  // Render Board
  boardEl.innerHTML = "";
  for (let i = 0; i < 5; i++) {
    boardEl.appendChild(renderCardSlot(board[i]));
  }

  // Render Hero
  heroCardsEl.innerHTML = "";
  for (let i = 0; i < 2; i++) {
    heroCardsEl.appendChild(renderCardSlot(heroHand[i]));
  }
  heroLabelEl.textContent = heroLabelText;

  // Calcular Equity si hay mano seleccionada
  if (heroHand.length === 2) {
    const eq = calculateEquity(heroHand, board, 1500);
    equityValueEl.textContent = `${eq.toFixed(1)}%`;
  } else {
    equityValueEl.textContent = "--%";
  }

  // Estado de botones
  btnFlop.disabled = stage !== "INIT";
  btnTurn.disabled = stage !== "FLOP";
  btnRiver.disabled = stage !== "TURN";
  btnReset.disabled = stage === "INIT" && heroHand.length === 0;

  const labels: Record<Stage, string> = {
    INIT: "Presiona para repartir el Flop o elige tu mano",
    FLOP: "Flop repartido — Evalúa tu equity y acción",
    TURN: "Turn repartido — Equity actualizada",
    RIVER: "River repartido — Mano terminada",
  };
  stageLabel.textContent = labels[stage];
}

// Eventos
btnFlop.addEventListener("click", dealFlop);
btnTurn.addEventListener("click", dealTurn);
btnRiver.addEventListener("click", dealRiver);
btnReset.addEventListener("click", resetAll);

btnOpenMatrix.addEventListener("click", () => modal.classList.remove("hidden"));
btnCloseMatrix.addEventListener("click", () => modal.classList.add("hidden"));
modal.addEventListener("click", (e) => {
  if (e.target === modal) modal.classList.add("hidden");
});

buildMatrix();
rebuildRemainingDeck();
render();
