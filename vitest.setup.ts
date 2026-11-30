/**
 * Vitest muhiti uchun eng minimal `localStorage` shim.
 * API qatlami demo ma'lumotni localStorage'da saqlaydi; Node'da bu global yo'q.
 */
class MemoryStorage implements Storage {
  private map = new Map<string, string>()

  get length(): number {
    return this.map.size
  }

  clear(): void {
    this.map.clear()
  }

  getItem(key: string): string | null {
    return this.map.has(key) ? this.map.get(key)! : null
  }

  key(index: number): string | null {
    return [...this.map.keys()][index] ?? null
  }

  removeItem(key: string): void {
    this.map.delete(key)
  }

  setItem(key: string, value: string): void {
    this.map.set(key, String(value))
  }
}

const storage = new MemoryStorage()

Object.defineProperty(globalThis, 'localStorage', {
  value: storage,
  configurable: true,
})

Object.defineProperty(globalThis, 'window', {
  value: globalThis,
  configurable: true,
})

if (!('document' in globalThis)) {
  // i18n `document.documentElement.lang` yozadi
  Object.defineProperty(globalThis, 'document', {
    value: { documentElement: { lang: 'uz' } },
    configurable: true,
  })
}

export {}
