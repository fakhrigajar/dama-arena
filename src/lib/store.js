// Mağaza: jeton paketləri və alış.
//
// DİQQƏT: layihədə real ödəniş sistemi yoxdur — `purchasePack` alışı yalnız simulyasiya edir
// (pul çıxılmır, kart məlumatı soruşulmur). Real ödəniş üçün: server ödəniş provayderində
// (məs. Stripe Checkout) sessiya yaradır, ödənişi təsdiqləyən webhook-dan sonra jetonları
// serverdəki hesaba yazır. Brauzerdə (localStorage-də) saxlanılan balans heç vaxt etibarlı sayılmamalıdır.

export const PACKS = [
  { id: 'p50', tokens: 50, price: 0.99 },
  { id: 'p200', tokens: 200, price: 2.99 },
  { id: 'p500', tokens: 500, price: 4.99 },
  { id: 'p1500', tokens: 1500, price: 11.99 },
  { id: 'p3000', tokens: 3000, price: 22.99 },
  { id: 'p5000', tokens: 5000, price: 34.99 },
];

export const DEMO_PAYMENTS = true;

export const formatUsd = (n) => `$${n.toFixed(2)}`;

// Ən kiçik paketlə müqayisədə 1 dollara neçə faiz çox jeton düşür
const base = PACKS[0].tokens / PACKS[0].price;
export const bonusPercent = (pack) => Math.round(((pack.tokens / pack.price) / base - 1) * 100);
export const BEST_VALUE = PACKS.reduce((a, b) => (b.tokens / b.price > a.tokens / a.price ? b : a)).id;

// Simulyasiya: qısa "emal" gecikməsindən sonra uğurlu nəticə qaytarır
export function purchasePack(pack) {
  return new Promise((resolve) => setTimeout(() => resolve({ ok: true, orderId: `demo-${Date.now().toString(36)}` }), 1100));
}
