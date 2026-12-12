# 12 — Дизайны аудит (одоогийн төлөв)

Эх зураг: `docs/design-audit/before/<viewport>/NN-*.png` (mobile-360, mobile-390, tablet-768, desktop-1440).
Үүсгэх: `npm run build && npm run start -- --port 3120`, дараа нь `node scripts/capture-design.mjs`.
Хэмжилт: `docs/design-audit/before/metrics.json`. RSVP API браузерт mock хийгдсэн тул Google Sheets-д бичихгүй.

Тэмдэглэл: хэсэг тус бүрийн зураг (element screenshot) дээр fixed элементүүд (skip-link "Үндсэн мэдээлэл рүү очих", scroll-progress алтан зураас) дундуур харагддаг — энэ нь зураг авалтын нөлөө, алдаа биш. Харин дараах "хөвөгч товчнууд контентийг халхлах" нь бодит viewport-д ч үүснэ.

## Хэсэг бүрийн ажиглалт

| # | Хэсэг | Сайн | Асуудал | Түвшин |
|---|-------|------|---------|--------|
| 01 | Cover | Логог том, брэнд тод, desktop дээр маш гоё; CTA тод | Mobile дээр тайлбар мөр (11px) нэг мөрөнд шахагдсан; "Урилгыг үзэх" бүдэг; доод мөрний "12.24 — 12.25" чимэглэлтэй давхцсан; "Хөгжим тоглуулах" товч дараагийн хэсгийн гарчгийг халхалсан | P1 |
| 02 | Welcome | Том serif гарчиг, уншигдахуйц | Narration товч + eyebrow + гарчиг зэрэг олон давхарга; mobile-д хөвөгч товч гарчгийг халхалдаг | P1 |
| 03 | Баярын тов | Карт бүр огноо/цаг/countdown/CTA-тай, ойлгомжтой шатлал | Карт өндөр (≈1 дэлгэц), 3 карт давтагдсан countdown → урт гүйлгэлт; "12 дугаар сар" жижиг, том "24" нь секундийн дугуйтай давхцахгүй ч sock-companion давхарлана; секундийн ring тоотой давхцсан харагддаг | P1 |
| 04 | Байршил | Tap-to-load map poster, tab-ууд, 3 CTA (Чиглэл/Google Maps/Хуулах) | Постер болон мэдээллийн карт 2 дахин ижил координат/нэр давтсан; хөвөгч товчнууд tab-ын дээр | P2 |
| 05–06 | Хувцаслалт, Хөтөлбөр | Урсгалтай, брэнд өнгө | Хөтөлбөр "удахгүй" төлөв — хоосон хэсэг хэт өндөр эсэхийг desktop дээр шалгах | P2 |
| 07–09 | Сугалаа, Аюулгүй байдал, Wish | Тусгай хэсэг, ойлгомжтой | Дугаарлалт байхгүй (01–04, дараа нь 07) — хөвөгч chip "2/7", "7/7"-тай зөрнө | P2 |
| 10 | RSVP (хоосон/алдаа) | Алдаа нэг дор жагсаагдаж, талбар руу холбоос; inline алдаа, тоолуур (0/10) | Алдааны хураангуй + дээд талын мессеж + inline алдаа = 3 давхар давталт (mobile-д ≈ 1 дэлгэц); хөвөгч chip/товчнууд талбар дээр давхцаж бичих хэсгийг халхалдаг (**бодит саад**) | **P0** |
| 10d | RSVP (амжилт) | Ногоон баталгаа мессеж | Амжилтын дараа бүх форм дахин харагдаж, бүдгэрсэн хоосон талбарууд үлддэг; "Бүртгэлийн дугаар: UUID" дан мөрөнд тасарч харагддаг; дараагийн алхам (хуанли нэмэх, байршил) байхгүй | P1 |
| 10e | RSVP (хаалттай) | Тодорхой мессеж | Хоосон форм бүдэг харагдсаар (хэрэггүй), "Төлөвийг дахин шалгах" жижиг, хөвөгч товчнуудтай давхцсан | P1 |
| 11 | Footer | — | (зургаар шалгана) | — |

## Хэмжилтийн дүн (metrics.json)
- Хэвтээ overflow: 360/390/1440 → 0; **tablet-768 → 46px** (marquee/декор дүүрэн дэлгэцээс гарсан; bug).
- Tap target < 44px: `brand-link` (130×27), `nav-rsvp` (42), `calendar-link` (42×42), `back-to-top` (30–33×44), footer линкүүд (20px өндөр).
- 12px-ээс жижиг бичвэр: eyebrow 11px, hero-description 11.2px (360px), `event-location` 11px, `scene-caption` 11px, `venue-poster-coords` 11px, зарим 10px.

## Тэргүүлэх асуудлууд
1. **P0** — Mobile-д хөвөгч удирдлагууд (Автоматаар үзэх / Хөгжим / chip "n/7" / sock-companion) форм болон гарчгийг халхалдаг.
2. **P0/P1** — Tablet 768px дээр хэвтээ 46px overflow.
3. **P1** — RSVP: алдааны давхар давталт; амжилтын төлөв бүтэн формыг үлдээнэ; UUID тасарна; дараагийн алхам алга.
4. **P1** — Жижиг бичвэр (10–11px), жижиг tap target-ууд; hero тайлбар nowrap.
5. **P2** — Хэсгийн дугаарлалт, давхардсан мэдээлэл (байршил), урт гүйлгэлт (≈14,300px mobile).

## Дараагийн алхам
`C:\Users\purevdorj.m\.claude\plans\…md` төлөвлөгөөний Phase 3-ыг дээрх эрэмбээр хэрэгжүүлнэ; дууссаны дараа `OUT=docs/design-audit/after` гаргаж харьцуулна.

## Шинэчлэл — CSS/layout засвар (src/app/polish.css)
- Tablet 768px хэвтээ overflow 46px → 0 (3 картын grid `minmax(0,1fr)`, 900px-ээс доош нэг багана).
- Mobile: хөгжмийн товч дүрс-only, "journey" chip нуугдсан, sock жижигэрсэн; RSVP талбарт focus хийхэд хөвөгч удирдлагууд бүдгэрнэ.
- Бичвэр: хамгийн бага 12px (hero тайлбар mobile-д wrap, 14px), eyebrow 12px.
- Tap target: brand, nav-rsvp, calendar-link, back-to-top, footer линк ≥44px (үлдсэн: 2 жижиг линк — шалгана).
- RSVP: амжилтын төлөвт зөвхөн баталгаа + ✓, UUID wrap; хаалттай үед форм нуугдана; алдааны хураангуйтай үед давхар мессеж нуугдана.
- Шалгалт: lint (0 error), unit, e2e 60/60 ногоон. "After" зураг: `docs/design-audit/after/`.

## Шинэчлэл 2 — навигаци ба ритм
- Mobile-д sticky «Ирэхээ мэдэгдэх» товч (`src/components/sticky-rsvp.tsx`): нүүр хэсгийг өнгөрсний дараа гарч, RSVP хэсэгт орвол нуугдана; хөвөгч удирдлагууд дээш шилжинэ. Шинэ e2e тест нэмсэн.
- Хэсгийн дугаарлалт 01–08 тасралтгүй болсон (Ерөөл = 07, Бүртгэл = 08), e2e тесттэй.
- Mobile дээрх арга хэмжээний картууд намхавтар (padding 22px, өдөр 76px).
- Cover-ийн доод линк ≥44px.
- Хийгээгүй: анимацийг бүхэлд нь унтраах toggle (одоогийн `prefers-reduced-motion` дэмжлэг хэвээр), хуудсыг богиносгох бүтцийн өөрчлөлт.

## Шинэчлэл 3 — үлдсэн хэсгүүдийн шалгалт
- Бүх viewport-ийн хэсгүүд болон нэмэлт төлөвүүдийг (opening, газрын зураг ачаалсан, reduced-motion, forced-colors, print) дахин авч үзсэн: `docs/design-audit/after/`.
- Олдсон ба засагдсан: footer-ийн хуанли/байршлын дүрс мөрөөс доош унасан (өмнөх засварын регресс) → залруулсан; хөвөгч «Автоматаар үзэх» footer-ийн copyright-ыг халхалдаг → footer харагдахад нуугдана; «Регистрийн дугаар» талбарын дээд зай; cover-ийн доод мөр чимэглэлийн доор орсон; арга хэмжээний картын хоосон зай.
- RSVP алдааны хураангуй: зөвхөн талбарын нэр (товчлуур хэлбэрээр), шалтгаан нь талбар доороо (дэлгэц уншигчид sr-only хэвээр).
- Контраст: бичлэгийн скриптээр шалгаж, цайвар дэвсгэр дээрх алтлаг/саарал жижиг бичвэрийг 4.5:1 болгосон (`--muted`, eyebrow, coords, card-number). Градиент/зурагтай дэвсгэр дээрх (wish, footer, lottery) хэмжилт найдваргүй тул нь axe-ээр гараар шалгах шаардлагатай.
- Шалгалт: lint 0 алдаа, unit 45/45, e2e 63 ногоон (1 skip).

## Шинэчлэл 4 — axe-core хүртээмжийн шалгалт
- `npm run check:a11y` (`scripts/check-a11y.mjs`): axe-core, WCAG 2.0/2.1 A+AA + best-practice, mobile-390 ба desktop-1440, хуудас ба RSVP алдааны төлөв. **Эхлээд 3 төрлийн зөрчил**, одоо **0**.
  - `color-contrast` (54 цэг): `.intro-copy` өнгө 4.39:1 → 4.5-аас дээш болгосон.
  - `label-content-name-mismatch` (6): «Байршил харах», footer-ийн хуанлийн линкүүдийн aria-label харагдах бичвэрээр эхэлдэг болсон.
  - `region` (1): sticky товч `nav` landmark-д орсон.
- Өөрийн өмнөх засварын регресс олдсон: eyebrow-ийн шинэ цайвар-дэвсгэрийн өнгө хар ягаан «Хувцаслалт» хэсэгт 2.3:1 болсон байсан → тэр хэсэгт тусад нь цайвар өнгө.
- `npm run check:contrast` (`scripts/check-contrast-images.mjs`): axe-ийн шалгаж чадахгүй градиент/зурган дэвсгэр дээрх бичвэрийг бодит пиксел дээр хэмждэг (бүх бичвэрийг нууж, scroll-ийн слайс бүрийг зураглан, бичвэрийн хайрцгийн 15-р перцентил контрастыг тооцно). Үр дүн: 0 зөрчил (decorative `aria-hidden` хасагдсан).
- Дутуу: дэлгэц уншигч (NVDA) болон keyboard-ээр гараар шалгаагүй; axe-ийн «need review» 1 зүйл нь дээрх зураг дэвсгэртэй контраст, пикселийн шалгалтаар хаагдсан.

## Update 5 — Lighthouse (production build, localhost, 2026-12-12)

| Хэмжүүр | Mobile (4× CPU throttle) | Desktop |
|---|---|---|
| Performance | 68 | 97 |
| Accessibility | 100 | 100 |
| Best practices | 100 | 100 |
| SEO | 66 | 66 |
| LCP | 3.5 s | 1.1 s |
| CLS | 0 | 0 |
| TBT | 890 ms | 10 ms |
| FCP | 1.4 s | 0.5 s |
| Speed Index | 4.3 s | 1.4 s |
| Нийт хэмжээ | 1,075 KiB | 1,008 KiB |

- **SEO 66** нь «Page is blocked from indexing» гэсэн нэг дүрмээс. Локал орчинд `isPreview` асаалттай (`robots: index:false`) тул энэ нь санаатай; production-д `isPreview` унтарсан эсэхийг deploy-ийн өмнө шалгана.
- **LCP элемент** нь cover-ийн лого зураг (`.hero-logo-float img`). `fetchpriority=high` тавигдсан, eager, анхны HTML-д байгаа. TTFB 26 ms, ачаалалт ~150 ms, харин **element render delay ≈ 850 ms**. Иймд зургийн хэмжээ/`sizes` биш, main thread завгүй байгаа нь шалтгаан.
- **Main thread (mobile)**: style/layout ≈ 4.8 s, paint/composite ≈ 3.1 s, script evaluation ≈ 1.0 s (throttle-тэй). JS-ээс илүү CSS (олон animation, filter, deco давхарга) нөлөөтэй.
- CLS 0, хүртээмж 100 — өмнөх засварууд баталгаажлаа.

Дараагийн боломжит алхам: cover дээрх animation/filter/particles-ийг mobile-д багасгаж style/layout зардлыг хэмжих (animation toggle-той хамт шийднэ). Raw JSON: `docs/design-audit/lh/` (gitignored).

## Update 6 — Mobile cover motion budget (Lighthouse mobile, 4× CPU)

Өөрчлөлт (≤700px, `polish.css`): cover-ийн feTurbulence noise, logo shine mask, snowfall, sparkle/garland/ornament animation, scroll-driven drift унтраасан; logo-in fade-ийг арилгасан (LCP элемент); `.hero-description`-д 3 мөрийн min-height (font swap CLS); sparkle видеог phone өргөнд ачаалахгүй; cover-ийн лого `unoptimized` (178 KB) байсныг `sizes` + `quality=90`-тэй оновчилсон.

| | Өмнө | Дараа (3 ажиллуулалт) |
|---|---|---|
| Performance | 68 | 84–88 (нэг хүйтэн ажиллуулалт 66, машины шуугиан) |
| LCP | 3.5 s | 2.1 s |
| TBT | 890 ms | 430–520 ms |
| CLS | 0 | 0 |
| Speed Index | 4.3 s | 3.0–3.4 s |

Туршилтын ажиллуулалтын хооронд ±20 оноо хэлбэлзэл байгаа тул дунджаар үнэлнэ. Үлдсэн main thread зардал: style/layout (~1.9 s throttle-тэй) — доод хэсгүүдийн deco/animation давхарга. Desktop өөрчлөгдөөгүй.

## Update 7 — Mobile motion budget for the lower sections

≤700px дээр scroll-driven drift/leave/settle, deco (garland, berries, frost, ornament, stars, helmet), scene/countdown/footer цас, хонх, wish-sock sway-г унтраасан (`polish.css`). Marquee, scroll-progress, truck-roll хэвээр.

Lighthouse mobile (4 ажиллуулалт): Performance **92 / 98 / 95 / 98** (өмнө 84–88), LCP 2.0 s (нэг хүйтэн 3.3 s), TBT 70–220 ms, CLS 0.001, Speed Index ~2.0 s. e2e 63 ногоон, 1 skip.

## Update 8 — Token consolidation

`polish.css`-ийн hardcode өнгө/хэмжээг `globals.css :root` дахь нэрлэсэн токен болгон нэгтгэсэн: `--muted` (#645458, override устсан), `--gold-text`, `--gold-text-soft`, `--gold-text-on-dark`, `--ink-warm`, `--ink-deep-warm`, `--ink-copy`, `--ink-coords`, `--focus-ring`, `--tap-min`. Давхардсан `.intro-copy` override-г устгасан. Харагдах өөрчлөлтгүй: axe 0 зөрчил, пиксел контраст 0, lint 0 алдаа. Шинэ өнгө нэмэхдээ эдгээр токеныг ашиглана.

## Update 9 — Keyboard script + manual checklist

`npm run check:keyboard` (`scripts/check-keyboard.mjs`) Tab-аар хуудсыг бүтнээр туулж, нуугдсан элемент дээр фокус орох, фокусын индикаторгүй элемент, урхи, scroll-д ороогүй фокусыг шалгана. Үр дүн: mobile 44, desktop 45 зогсоц, 0 асуудал. NVDA/гар шалгалтын жагсаалт: [13-a11y-manual-checklist.md](13-a11y-manual-checklist.md).

## Update 10 — Shorter phone page (first pass)

Phone (≤700px) page height 14,423 → 13,851 px (−4%), контент хасалгүй: countdown tile-ийг нарийн зурвас болгосон (3 карт), footer-ийн «Байршил» багана (карт/газрын зургийн линктэй давхардсан) нуусан, safety картын icon багана арилгаж нягтруулсан, сугалааны stub-ийн padding багасгасан. axe 0, пиксел контраст 0, keyboard 0 асуудал, e2e 63 ногоон.

Хамгийн урт хэсгүүд (phone): safety 2,308 · welcome 1,516 · rsvp 1,554 · location 1,418 · footer 1,193 · lottery 1,220 · events 1,777 px. Цаашид том хэмжээгээр богиносгох бол (брэндийн/агуулгын шийдвэр): safety-г accordion болгох, welcome-ийн winter-scene-ийг phone-д нуух, countdown-ыг карт тус бүр биш нэг удаа үзүүлэх.

## Update 11 — Safety accordion (phones)

`SafetyCard` (`src/components/safety-card.tsx`, client): ≤700px дээр safety картын гарчиг нь `button[aria-expanded][aria-controls]` болж жагсаалтыг эвхэнэ; «Архи…», «Тээвэр» гэсэн 2 онцлох карт нээлттэй эхэлнэ. Өргөн дэлгэц болон hydration-ээс өмнө (JS-гүй) бүх агуулга нээлттэй, гарчиг энгийн текст. Phone хуудасны өндөр 13,851 → 13,154 px (анхны 14,423-аас −9%). axe 0, пиксел контраст 0, keyboard 0 асуудал (phone 50 зогсоц), e2e 65 ногоон + шинэ accordion тест.

Анхаарах: phone дээр hydration-ийн дараа картууд эвхэгдэх тул доор байгаа хэсэг нэг удаа дээш шилжинэ (viewport-оос гадна учир CLS 0 хэвээр байх ёстой; Lighthouse-аар дахин хэмжинэ).
