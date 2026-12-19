// Kullanıcının kendi Claude API anahtarı. Yalnızca bu cihazda, tarayıcının
// localStorage'ında durur; koda, yedeğe ya da GitHub'a hiç girmez. Bu dosya
// Claude kütüphanesini içe aktarmaz, böylece açılış ekranı da anahtar var mı
// diye bakabilir ve kütüphane yalnızca gerektiğinde yüklenir.

const KEY_STORAGE = 'gymprogress.claudeApiKey'

export function getApiKey(): string | undefined {
  try {
    return localStorage.getItem(KEY_STORAGE) ?? undefined
  } catch {
    return undefined
  }
}

export function saveApiKey(key: string) {
  localStorage.setItem(KEY_STORAGE, key)
}

export function deleteApiKey() {
  localStorage.removeItem(KEY_STORAGE)
}

/** Ekranda gösterilecek kısaltılmış anahtar: "sk-ant-…a1b2". */
export function maskKey(key: string): string {
  return `${key.slice(0, 7)}…${key.slice(-4)}`
}

export function formatUsd(usd: number): string {
  const digits = usd < 0.01 ? 4 : usd < 0.1 ? 3 : 2
  return `$${usd.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: digits })}`
}
