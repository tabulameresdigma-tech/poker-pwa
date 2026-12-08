export type Suit = "spades" | "hearts" | "diamonds" | "clubs";

export interface Card {
  rank: string;
  suit: Suit;
  symbol: string;
  rankIndex: number; // 0 = '2' ... 12 = 'A'
  suitIndex: number; // 0..3
}

export const RANKS = [
  "A",
  "K",
  "Q",
  "J",
  "T",
  "9",
  "8",
  "7",
  "6",
  "5",
  "4",
  "3",
  "2",
];
export const SUITS: { name: Suit; symbol: string }[] = [
  { name: "spades", symbol: "♠" },
  { name: "hearts", symbol: "♥" },
  { name: "diamonds", symbol: "♦" },
  { name: "clubs", symbol: "♣" },
];

// Evalúa 7 cartas (representadas como enteros: rankIndex * 4 + suitIndex)
function evaluate7(cards: number[]): number {
  const rankCounts = new Int8Array(13);
  const suitCounts = new Int8Array(4);
  const suitMasks = new Int32Array(4);
  let rankMask = 0;

  for (let i = 0; i < 7; i++) {
    const r = cards[i] >> 2;
    const s = cards[i] & 3;
    rankCounts[r]++;
    suitCounts[s]++;
    suitMasks[s] |= 1 << r;
    rankMask |= 1 << r;
  }

  const getStraightHigh = (mask: number): number => {
    for (let r = 12; r >= 4; r--) {
      if ((mask & (0x1f << (r - 4))) === 0x1f << (r - 4)) return r;
    }
    if ((mask & 0x100f) === 0x100f) return 3; // Escalera A-2-3-4-5
    return -1;
  };

  // 1. Color y Escalera de Color
  for (let s = 0; s < 4; s++) {
    if (suitCounts[s] >= 5) {
      const sfHigh = getStraightHigh(suitMasks[s]);
      if (sfHigh >= 0) return (8 << 20) | sfHigh;

      let score = 5 << 20;
      let shift = 16;
      for (let r = 12; r >= 0 && shift >= 0; r--) {
        if (suitMasks[s] & (1 << r)) {
          score |= r << shift;
          shift -= 4;
        }
      }
      return score;
    }
  }

  // 2. Agrupar repeticiones (Póker, Trío, Pares, Cartas altas)
  let quad = -1;
  let trip1 = -1,
    trip2 = -1;
  let pair1 = -1,
    pair2 = -1;
  const singles: number[] = [];

  for (let r = 12; r >= 0; r--) {
    const c = rankCounts[r];
    if (c === 4) quad = r;
    else if (c === 3) {
      if (trip1 === -1) trip1 = r;
      else trip2 = r;
    } else if (c === 2) {
      if (pair1 === -1) pair1 = r;
      else if (pair2 === -1) pair2 = r;
      else singles.push(r);
    } else if (c === 1) {
      singles.push(r);
    }
  }

  // Póker
  if (quad !== -1) {
    let kicker = -1;
    for (let r = 12; r >= 0; r--) {
      if (r !== quad && rankCounts[r] > 0) {
        kicker = r;
        break;
      }
    }
    return (7 << 20) | (quad << 16) | (kicker << 12);
  }

  // Full House
  if (trip1 !== -1 && (trip2 !== -1 || pair1 !== -1)) {
    const p = trip2 !== -1 ? trip2 : pair1;
    return (6 << 20) | (trip1 << 16) | (p << 12);
  }

  // Escalera
  const stHigh = getStraightHigh(rankMask);
  if (stHigh >= 0) return (4 << 20) | stHigh;

  // Trío
  if (trip1 !== -1) {
    return (3 << 20) | (trip1 << 16) | (singles[0] << 12) | (singles[1] << 8);
  }

  // Doble Par
  if (pair1 !== -1 && pair2 !== -1) {
    const kicker = singles[0] ?? 0;
    return (2 << 20) | (pair1 << 16) | (pair2 << 12) | (kicker << 8);
  }

  // Un Par
  if (pair1 !== -1) {
    return (
      (1 << 20) |
      (pair1 << 16) |
      (singles[0] << 12) |
      (singles[1] << 8) |
      (singles[2] << 4)
    );
  }

  // Carta Alta
  return (
    (singles[0] << 16) |
    (singles[1] << 12) |
    (singles[2] << 8) |
    (singles[3] << 4) |
    singles[4]
  );
}

// Simulación Monte Carlo: Equity de Hero vs 1 rival con mano aleatoria
export function calculateEquity(
  hero: Card[],
  board: Card[],
  iterations = 1500,
): number {
  if (hero.length !== 2) return 0;

  const dead = new Set<number>();
  const heroIds = hero.map((c) => c.rankIndex * 4 + c.suitIndex);
  const boardIds = board.map((c) => c.rankIndex * 4 + c.suitIndex);
  heroIds.forEach((id) => dead.add(id));
  boardIds.forEach((id) => dead.add(id));

  const remaining: number[] = [];
  for (let i = 0; i < 52; i++) {
    if (!dead.has(i)) remaining.push(i);
  }

  const cardsNeededForBoard = 5 - boardIds.length;
  const totalDraw = cardsNeededForBoard + 2; // +2 cartas del rival
  let wins = 0;

  const hero7 = new Array<number>(7);
  const villain7 = new Array<number>(7);
  hero7[0] = heroIds[0];
  hero7[1] = heroIds[1];

  for (let b = 0; b < boardIds.length; b++) {
    hero7[2 + b] = boardIds[b];
    villain7[2 + b] = boardIds[b];
  }

  for (let iter = 0; iter < iterations; iter++) {
    // Barajado parcial Fisher-Yates solo para las cartas necesarias
    for (let i = 0; i < totalDraw; i++) {
      const j = i + Math.floor(Math.random() * (remaining.length - i));
      const tmp = remaining[i];
      remaining[i] = remaining[j];
      remaining[j] = tmp;
    }

    // Completar board
    for (let b = 0; b < cardsNeededForBoard; b++) {
      const card = remaining[b];
      hero7[2 + boardIds.length + b] = card;
      villain7[2 + boardIds.length + b] = card;
    }

    // Cartas del rival
    villain7[0] = remaining[cardsNeededForBoard];
    villain7[1] = remaining[cardsNeededForBoard + 1];

    const hScore = evaluate7(hero7);
    const vScore = evaluate7(villain7);

    if (hScore > vScore) wins += 1;
    else if (hScore === vScore) wins += 0.5;
  }

  return (wins / iterations) * 100;
}
