// Müvəqqəti söndürülmüş imkanlar. Bu faylı həm sayt, həm server oxuyur:
// dəyişəndən sonra saytı yenidən yığın (npm run build) və serveri yenidən başladın.
export const FEATURES = Object.freeze({
  // Hesablar: qeydiyyat, giriş, jeton balansı və onlayn oyunda jeton qoyulması.
  // Bağlı olanda onlayn oyun hesabsız oynanılır: rəqib oyunçunu «Qonaq 1234» adı ilə görür, jeton yoxdur.
  accounts: false,
  // Mağaza: jeton paketlərinin alışı. Yalnız hesablar açıq olanda işləyir.
  store: false,
});

export const ACCOUNTS = FEATURES.accounts;
export const STORE = FEATURES.accounts && FEATURES.store;
