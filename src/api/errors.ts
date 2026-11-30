/**
 * Xato turlari — `client.ts`, `shop.ts`, `portal.ts`, `signup.ts` va guard uchun yagona manba.
 * Aylanma importni oldini olish uchun alohida faylda.
 */
export class ApiError extends Error {
  code: string
  constructor(code: string, message: string) {
    super(message)
    this.code = code
  }
}
