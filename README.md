# Fitnes Zal CRM — React

TZ (`TZ_Fitnes_Zal_CRM_React.pdf`) asosida qurilgan web CRM: **bitta fitnes zal** uchun a'zolar,
abonementlar, check-in, kassa va direktor hisobotlari — bitta tizimda.

> Bu frontend-only demo: ma'lumotlar `localStorage`da saqlanadi va mock REST API orqali beriladi.
> Haqiqiy NestJS/FastAPI backend ulanganda `src/api/client.ts`, `src/api/shop.ts`, `src/api/portal.ts`
> va `src/api/signup.ts` ichidagi funksiyalar `httpRequest` chaqiruviga almashtiriladi — hook'lar va
> komponentlar o'zgarmaydi. `VITE_API_URL` berilganda /auth/* endpointlari allaqachon haqiqiy backendga
> ketadi (`src/api/http.ts`).

### Xavfsizlik modeli (demo)
- Har bir API mutatsiyasi `assertPermission`/`assertRole` bilan rolni tekshiradi (`src/api/guard.ts`).
- Sessiya `localStorage`da faqat `userId` saqlaydi; rol/ma'lumot har safar DB'dan o'qiladi —
  localStorage'dagi `role`ni qo'lda o'zgartirib huquq oshirib bo'lmaydi.
- Mijoz o'ziga abonement yoza olmaydi: `/my/tariffs` faqat **so'rov** yuboradi, faollashtirish resepshn kassasida.

---

## Ishga tushirish

```bash
npm install
npm run dev        # http://localhost:5173
```

Boshqa buyruqlar:

```bash
npm run build      # tsc -b && vite build  → dist/
npm run preview    # production build'ni ko'rish
npm run typecheck  # faqat tip tekshiruvi
npm run lint       # ESLint (React hooks + TS)
npm test           # Vitest (50 test)
```

CI: `.github/workflows/ci.yml` — lint → typecheck → test → build.

**Talab:** Node.js 20+ (test qilingan: Node 24, npm 11).

---

## Demo hisoblar

### Xodimlar — biz bergan login va parol bilan kiradi

| Rol | Login | Parol | Nima ko'radi |
|---|---|---|---|
| Direktor | `director` | `director123` | Hamma sahifa, sof foyda, tasdiqlar, sozlamalar, audit, taklif kodlari |
| Resepshn | `reception` | `reception123` | Check-in, a'zolar, tariflar, kassa, **mahsulot sotuvi (POS)**, jadval |
| Resepshn (RU) | `reception2` | `reception123` | Xuddi shu, interfeys rus tilida |
| Trener | `trainer` | `trainer123` | Faqat o'z jadvali, davomat va **o'z mijozlari** |

**Direktor PIN (check-in override uchun): `1234`**

### Mijozlar — email yoki telefon bilan o'zi ro'yxatdan o'tadi

| Login | Parol | Kim |
|---|---|---|
| `member1` | `member123` | Demo mijoz (Toshmatov Temur) |
| o'zi tanlagan login/email/telefon | o'zi tanlagan | Ro'yxatdan o'tgan har bir yangi mijoz |

Mijoz kabineti: **`/my`** — o'z abonementi, to'lovlari, tashriflari, tariflar, jadval, profili.
Mijoz **hech qachon** boshqa a'zoning ma'lumotini ko'rmaydi.

## TZ bo'yicha nima qilindi

### 1. Rollar va huquqlar
- `src/shared/lib/permissions.ts` — yagona huquq jadvali (`ROLE_PERMISSIONS`), `can()` helper.
- `<RequireRole roles={[...]}>` route darajasida; menyu va tugmalar rolga qarab yashiriladi.
- Resepshn to'lovni **o'chira olmaydi** — faqat so'rov yuboradi (direktor tasdiqlaydi).
- Resepshn chegirma limiti **10%**; undan ko'pi avtomatik tasdiqqa ketadi.

### 2. Ro'yxatdan o'tish — email yoki telefon bilan (oddiy sayt kabi)

Mijoz **hech qanday kod talab qilmasdan** o'zi ro'yxatdan o'tadi:

1. `/register` — ism, **telefon YOKI email**, parol, rozilik
2. A'zo + kabinet hisobi avtomatik yaratiladi
3. Login:
   - telefon bilan ro'yxatdan o'tsa → telefon raqamining oxirgi 9 raqami (`933334455`)
   - email bilan ro'yxatdan o'tsa → **email manzil** (`nargiza@example.com`)
4. Kirish **login / email / telefon** — uchtasidan qaysi biri bilan bo'lsa ham ishlaydi

**Xodimlar** (direktor/resepshn/trener) bu sahifadan ro'yxatdan o'tolmaydi —
ularga hisob faqat direktor tomonidan beriladi va faqat login+parol bilan kiradi.

**Validatsiya:** parol ≥8 belgi, parol tasdiqlash, dublikat email/telefon rad etiladi,
shaxsiy ma'lumotga rozilik majburiy (TZ 8-bo'limi).

Fayllar: `src/api/signup.ts`, `src/pages/RegisterPage.tsx`

### 3. Sahifalar (12 route)

| Route | Sahifa | Kim ko'radi |
|---|---|---|
| `/login` | Kirish | Hamma |
| `/checkin` | Check-in (asosiy ekran) | Direktor, Resepshn |
| `/members` | A'zolar ro'yxati | Direktor, Resepshn |
| `/members/:id` | A'zo kartochkasi | Direktor, Resepshn |
| `/tariffs` | Tariflar | Direktor (tahrir), Resepshn (ko'rish) |
| `/cashbox` | Kassa va smena | Direktor, Resepshn |
| `/pos` | **Mahsulot sotuvi (POS)** | Direktor, Resepshn |
| `/my-clients` | **Trenerning mijozlari** | Faqat trener |
| `/print/sale/:id` | Mahsulot cheki | Direktor, Resepshn, Mijoz (o'zi) |
| `/expenses` | Xarajatlar | Direktor |
| `/schedule` | Jadval va darslar | Hamma (trener faqat o'ziniki) |
| `/trainers` | Trenerlar va maosh | Direktor |
| `/reports` | Hisobotlar | Direktor |
| `/approvals` | Tasdiqlar | Direktor |
| `/settings` | Sozlamalar | Direktor |
| `/print/receipt/:id` | Chek (58/80 mm) | Direktor, Resepshn, Mijoz (faqat o'z cheki) |
| `/register` | Ro'yxatdan o'tish (email/telefon) | Ochiq |
| `/my/*` | **Mijoz kabineti** (7 sahifa) | Faqat mijoz |

**Mijoz kabineti (`/my`):** Bosh sahifa · Abonementim · To'lovlarim · Tashriflarim · Tariflar · Dars jadvali · Profilim

### 3a. Trener ↔ mijoz bog'lanishi

- `Member.trainerId` — har bir a'zoga bitta trener biriktiriladi
- **A'zo kartochkasida** trener tanlanadi (direktor/resepshn) → auditga yoziladi
- **A'zolar jadvalida** trener ustuni ko'rinadi
- **Trener `/my-clients`** sahifasida faqat **o'z** mijozlarini ko'radi:
  abonement holati, kun/tashrif qoldi, qarz, bu oy tashriflari, o'z darslarida qatnashgani
- Trener boshqa trenerning mijozlarini **ko'ra olmaydi** (API darajasida ham tekshiriladi)

### 3b. Mahsulot sotuvi — POS (resepshn)

Sport oziq-ovqat, ichimlik, jihoz va aksessuarlar sotiladi:

- Mahsulot kartochkalari + kategoriya filtri + qidiruv (nom/SKU)
- Savat: qty +/−, qatorni o'chirish
- **Mijoz ixtiyoriy** — bog'lanmasa "o'tib ketuvchi xaridor"
- Chegirma (so'm), **bitta yoki aralash to'lov** (naqd + terminal)
- Sotuv yakunlanganda: **ombor avtomatik kamayadi**, smenaga bog'lanadi,
  foyda hisoblanadi, 58/80 mm chek chiqadi
- **Ombor yetmasa sotuv bloklanadi** (qismiy sotuv yo'q)
- Sotuvni bekor qilish → mahsulot omborga qaytadi
- Kam qoldiq ogohlantirishi; direktor `/settings` → **Mahsulotlarni boshqarish**
  bo'limida mahsulot qo'shadi, tahrirlaydi, kirim qiladi

Fayllar: `src/api/shop.ts`, `src/pages/PosPage.tsx`, `src/pages/TrainerClientsPage.tsx`,
`src/features/products/ProductsTab.tsx`, `src/features/members/TrainerAssignBlock.tsx`

### 4. Check-in ekrani
- Kursor doim qidiruv maydonida; skaner klaviatura kabi ishlaydi (Enter → so'rov).
- Qidiruv tartibi: **karta UID** → **telefon oxirgi 4 raqami** → to'liq telefon → ism.
- Natija rang bilan: 🟢 yashil / 🟡 sariq (qarzi bor) / 🔴 qizil (sababi bilan).
- Qizil holatda **"Direktor ruxsati"** — PIN + majburiy sabab, auditga yoziladi.
- Yon panelda bugungi tashriflar va "Zalda hozir" hisoblagichi.

### 5. Asosiy biznes qoidalari (`/settings`da o'zgartiriladi)

| Qoida | Boshlang'ich qiymat |
|---|---|
| "Muddati tugayotgan" | 3 kun yoki 2 tashrif |
| Resepshn chegirma limiti | 10% |
| Muzlatish | 3–30 kun bir martada, jami 60 kun |
| Qarz muddati | 14 kun |
| Qarz bilan kirish | narxning 50%idan oshmasa |
| Takroriy kirish | 3 soat ichida tashrif ayirilmaydi |
| Avto-chiqish | 3 soat |
| Birinchi tashrifdan | 30 kun kutish |

Qo'shimcha:
- To'lov **hech qachon o'chirilmaydi** — faqat `Bekor qilingan` / `Qaytarilgan` statusiga o'tadi.
- **Narx surati**: abonementda sotuv paytidagi narx saqlanadi.
- Tarif o'chirilmaydi, faqat nofaol qilinadi.
- Bir nechta abonement: yangisi eskisi tugagach boshlanadi.
- Smena yopilgach to'lovlar o'zgarmaydi; kutilgan/haqiqiy naqd farqi yoziladi.
- Trener maoshi faqat "o'tkazildi" darslar bo'yicha; to'langanda xarajatga **bitta** yozuv tushadi.
- Chekda "Ichki hisob cheki — fiskal chek emas".
- **Tushum** = davrda olingan pul − qaytarishlar (qarz kirmaydi). **Sof foyda** = Tushum − Xarajat.

### 5a. Dizayn tizimi

Yagona dizayn tili — barcha sahifalar shu tokenlardan foydalanadi:

| Element | Qiymat |
|---|---|
| **Brend rang** | Zumrad (`brand-50…950`), gradient `brand-500 → brand-700` |
| **Neytral** | Sovuq slate (`ink-50…950`) |
| **Semantik** | `success` / `warning` / `danger` / `info` — to'liq 50–900 shkalalar |
| **Shrift** | Inter (400–800), `tabular-nums` raqamlar uchun |
| **Radius** | `xl .875rem` · `2xl 1.125rem` · `3xl 1.5rem` |
| **Soyalar** | `card` · `card-hover` · `pop` · `glow` |
| **Animatsiya** | `fade-in` · `zoom-in` · `slide-up` · `pulse-ring` (spring easing) |

**Komponentlar** (`src/shared/ui`):
- `Button` — 8 variant (primary, outline, ghost, subtle, danger, success, white, secondary) × 4 o'lcham
- `Card` — `surface` + `surface-interactive` (hover lift)
- `Input` / `Select` / `Textarea` — yagona fokus halqasi (`ring-brand-500/12`)
- `Modal` — ESC bilan yopiladi, scroll lock, mobil'da pastdan chiqadi
- `Badge` — 7 rang + `dot` indikator
- `Avatar` — ismdan barqaror gradient generatsiya
- `StatCard` — yorliq + katta raqam + trend + glow
- `Tabs` — segmented control
- `Empty` — ikonka + matn + CTA
- `Skeleton` — shimmer animatsiya
- `Progress`, `Toast`, `LangToggle`

**Layout:**
- Sidebar **5 guruhga** bo'lingan: Kundalik ish · Sotuv va kassa · Operatsiyalar · Tahlil · Tizim
- Glass topbar (`backdrop-blur`), smena holati indikatori
- Sahifa o'tishda `fade-in` animatsiya
- Mobil: drawer menyu, 390px da gorizontal scroll yo'q

### 6. Frontend arxitektura

```
src/
  app/          # App, router, layout, RequireRole, RoleHome
  pages/        # har bir route uchun sahifa (14 ta)
  features/     # (mantiq pages/ va api/ ichida)
  shared/
    ui/         # Button, Input, Select, Modal, Badge, Card, Tabs, Toast, Icon…
    lib/        # date, permissions, utils
    i18n/       # uz.json, ru.json
    types.ts
  api/
    db.ts       # seed + localStorage persistence
    domain.ts   # biznes qoidalari (check-in evaluator, status derive)
    client.ts   # mock REST API (TZ 6-bo'lim endpointlariga mos)
  store/        # zustand: auth, ui
```

**Stack TZ bo'yicha:** React 18 + Vite + TypeScript, Tailwind CSS, React Router v6, TanStack Query,
Zustand, React Hook Form + Zod, Recharts, SheetJS (xlsx), qrcode.react, dayjs (Asia/Tashkent), i18next.

### 7. UX detallari
- Pul formati bitta funksiyada: `formatMoney()` → `1 250 000 so'm`.
- Rol tekshiruvi: `can('payments.void')` + `<RequireRole>`.
- Access token xotirada, refresh token httpOnly cookie (mock'da izohlangan).
- Chek: alohida sahifa, `@media print`, 58/80 mm CSS, `window.print()`.
- Veb-kamera: `getUserMedia`, rasm 300 KB gacha kichraytiriladi.
- Sessiya: 12 soat faolsizlikdan keyin yopiladi; 5 xato urinishdan keyin 15 daqiqa blok.
- UZ ↔ RU to'liq: interfeys, chek, hisobot va Excel ham.

---

## Demo ma'lumotlar

Birinchi ochilishda 180 ta a'zo, 6 ta tarif, abonementlar, to'lovlar, tashriflar, smenalar,
xarajatlar, jadval va tasdiq so'rovlari avtomatik yaratiladi (`src/api/db.ts`).

**Ma'lumotni noldan boshlash:** brauzer DevTools → Application → Local Storage →
`fitcrm.db.v9`, `fitcrm.auth`, `fitcrm.lang` kalitlarini o'chiring va sahifani yangilang.
Eski `fitcrm.db.v8` ma'lumoti birinchi ochilishda avtomatik ko'chiriladi (migratsiya).

---

## Backend'ga ulash

`src/api/client.ts` — barcha so'rovlar bitta faylda, TZ 6-bo'limidagi endpointlarga mos:

```
/auth/login, /auth/refresh, /auth/logout, /auth/me
/members, /members/:id, /members/:id/history
/import/template, /import/members?dryRun=true, /import/members
/tariffs, /tariffs/:id
/subscriptions, /subscriptions/:id/freeze, /freezes/:id/end
/checkins/lookup, /checkins, /checkins/:id/checkout, /checkins/:id/cancel, /checkins/today
/shifts/current, /shifts/open, /shifts/:id/close
/payments, /payments/:id/void-request, /payments/:id/refund-request
/approvals, /approvals/:id/approve, /approvals/:id/reject
/expenses, /schedules, /sessions, /sessions/:id/attendance
/trainers, /salaries/calculate, /salaries/:id/pay
/reports/summary, /reports/expiring, /reports/debtors, /reports/export
/settings, /users, /audit
```

Har bir funksiya imzosini saqlab, ichini `fetch`/`axios` chaqiruviga almashtiring.
`ApiError` bilan bir xil `{ code, message }` formatini qaytaring.

---

## Ma'lumotlar modeli

TZ 7-bo'limga mos 16 ta jadval `src/shared/types.ts`da tiplashtirilgan:
`users, members, tariff_plans, subscriptions, subscription_freezes, check_ins, cash_shifts,
payments, expenses, trainers, schedules, class_sessions, session_attendances, salary_payments,
settings, audit_logs`.

Pul — butun son (so'm), float emas. Vaqt UTC'da saqlanadi, Toshkent vaqtida ko'rsatiladi.

---

## MVP'dan tashqarida (2-bosqich)

Bar/ombor, lidlar voronkasi, SMS/Telegram, Payme/Click, turniket, oflayn rejim, fiskal chek.
Kod modulli yozilgan — bular qayta yozmasdan qo'shiladi.

---

## Skriptlar

| Fayl | Tavsif |
|---|---|
| `npm run dev` | Vite dev server, HMR |
| `npm run build` | Tip tekshiruvi + production build |
| `npm run typecheck` | Faqat `tsc --noEmit` |
| `npm run preview` | `dist/`ni lokal serverda ko'rish |


