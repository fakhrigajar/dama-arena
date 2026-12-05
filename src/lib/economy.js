// Jeton iqtisadiyyatı — brauzer də, server də eyni sabitləri işlədir

export const GIFT = 100; // yeni hesaba xoş gəldin hədiyyəsi
export const STAKE = 10; // onlayn oyunda hər oyunçunun ortaya qoyduğu jeton
export const POT = STAKE * 2; // qalibin aldığı

// Mağaza paketləri (qiymət ABŞ dolları ilə)
export const PACKS = [
  { id: 'p50', tokens: 50, price: 0.99 },
  { id: 'p200', tokens: 200, price: 2.99 },
  { id: 'p500', tokens: 500, price: 4.99 },
  { id: 'p1500', tokens: 1500, price: 11.99 },
  { id: 'p3000', tokens: 3000, price: 22.99 },
  { id: 'p5000', tokens: 5000, price: 34.99 },
];

export const formatUsd = (n) => `$${n.toFixed(2)}`;

// Ən kiçik paketlə müqayisədə 1 dollara neçə faiz çox jeton düşür
const base = PACKS[0].tokens / PACKS[0].price;
export const bonusPercent = (pack) => Math.round((pack.tokens / pack.price / base - 1) * 100);
export const BEST_VALUE = PACKS.reduce((a, b) => (b.tokens / b.price > a.tokens / a.price ? b : a)).id;
