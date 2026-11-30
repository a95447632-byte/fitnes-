# OLYMP Fitness — Face ID Backend API

TypeScript + Express + Zod + JWT asosida yozilgan, **Face ID** (veb-kamera `128-d`/`512-d` descriptor va apparat turniket terminallari) bilan ishlaydigan backend API.

## Ishga tushirish

```bash
cd backend
npm install
cp .env.example .env
npm run dev
```

Server `http://localhost:4000` da ishga tushadi.
Frontendni ulash uchun asosiy loyihada `.env` fayliga qo‘shing:

```env
VITE_API_URL=http://localhost:4000
```

## Asosiy Endpointlar

### 1. Health & Auth
- `GET /api/health` — server va Face ID profil soni holati
- `POST /api/auth/login` — login/parol bilan kirish (`director` / `director123`, `reception` / `reception123`, `trainer` / `trainer123`, `member1` / `member123`)
- `POST /api/auth/register` — yangi mijoz ro‘yxatdan o‘tishi
- `GET /api/auth/me` — joriy foydalanuvchi (`Bearer <token>`)
- `POST /api/auth/refresh` — tokenni yangilash

### 2. Face ID API (`/api/face`)
- `POST /api/face/enroll` — a'zoning yuz vektorini (`descriptor: number[]`, `128-d` yoki `512-d`) va rasmini saqlash
  ```json
  {
    "memberId": "m_1",
    "descriptor": [0.12, -0.04, ...],
    "photoUrl": "data:image/jpeg;base64,...",
    "quality": 0.96,
    "deviceId": "cam-reception-1"
  }
  ```
- `POST /api/face/identify` — 1:N qidiruv: yuz vektori bo‘yicha a'zoni topish va abonement holatini (`green` / `yellow` / `red`) qaytarish
- `POST /api/face/checkin` — Face ID orqali zalga kirish: yuzni taniydi, abonementni tekshiradi, ruxsat bo‘lsa `CheckIn` yaratadi va tashrif limitidan 1 ta ayiradi
- `POST /api/face/verify` — 1:1 tekshiruv (`memberId` + `descriptor`)
- `GET /api/face/profiles/:memberId` — a'zoda Face ID ulanganligini tekshirish
- `DELETE /api/face/profiles/:memberId` — a'zoning Face ID profilini o‘chirish
- `POST /api/face/webhook/terminal` — Hikvision / Dahua / ZKTeco turniket terminallari uchun webhook (`x-terminal-key` headeri bilan)
  ```json
  {
    "deviceId": "turnstile-main-1",
    "personId": "FP-1001",
    "confidence": 0.98,
    "autoCheckin": true
  }
  ```

### 3. CRM API (`/api`)
- `GET /api/members`, `POST /api/members`, `GET /api/members/:id`
- `GET /api/tariffs`
- `POST /api/subscriptions`
- `GET /api/checkins/today`, `POST /api/checkins/:id/checkout`
- `GET /api/cashbox/shift`, `POST /api/cashbox/open`
- `GET /api/settings`
