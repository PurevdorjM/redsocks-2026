# Red Socks · Шинэ жилийн урилга

Next.js 16.4.6, React 19, TypeScript-д суурилсан Монгол урилга. Гурван арга хэмжээ, хөдөлгөөнт нээлт, тоолуур, газрын зураг, хуанлийн файл, тусгай аялгуу, ажилтны бүртгэлийн маягттай. Apps Script → Google Sheets холболтыг бодитоор шалгасан. Бодит арга хэмжээнүүдийн бүртгэл checkbox-оор хаалттай хэвээр.

## Локал ажиллуулах

Node.js 24 дээр шалгасан. Windows PowerShell-ийн execution policy `npm.ps1`-ийг хоригловол `npm.cmd` ашиглана.

```powershell
npm.cmd ci
npm.cmd run dev
```

Хуудас: `http://localhost:3000`. Порт ашиглагдаж байвал `npm.cmd run dev -- --port 3100`.

## Шалгах ба build хийх

```powershell
npm.cmd test
npm.cmd run lint
npx.cmd tsc --noEmit
$env:SITE_URL='http://localhost:3100'
npm.cmd run build
npm.cmd run start -- --port 3100
```

Сервер ажиллаж байх үед өөр терминалаас `npm.cmd run check:release` ажиллуулж HTTP, медиа, хуанли, OG зургийг шалгана. Энэ нь хөтчийн харагдах байдал, товч даралт болон бодит утасны шалгалтыг орлохгүй.

Production-д build хийхээс өмнө `SITE_URL`-д эцсийн HTTPS origin өгнө. Серверийн API байгаа тул static export ашиглахгүй.

## Агуулга, зураг, хөгжим

- Арга хэмжээ, газрын зураг, түр байршлын төлөв, хувцаслалт, хөтөлбөр: [invitation.ts](src/lib/invitation.ts).
- Хөтөлбөрийг хэрэглэгч дараа өгөхөөр шийдсэн. `programme` хоосон үед «Удахгүй» гэсэн хэсэг харагдана.
- Цагаан хадны кемпийн батлагдсан координат: `42.58748025333173, 107.4891279254096`. Газрын зураг баталгаажсан төлөвтэй.
- `npm.cmd run assets:design` — `project-docs/Red Socks` эхээс вэб зураг болон OG зурагт хэрэгтэй давхаргуудыг дахин бэлтгэнэ.
- `npm.cmd run assets:music` — хуучин синтезлэсэн 32 секундийн аялга үүсгэнэ (одоо ашиглагдахгүй; сайт `public/media/red-socks-main-theme.mp3`-ийг тоглуулна).
- Manrope, Cormorant Garamond фонт локалаас ачаална. Лиценз: [font-licenses.txt](public/font-licenses.txt).

## Sheets

Ажилтны бүртгэл нь **бүтэн регистр + 6 цифртэй ID**-гаар тулгана. [Холболтын заавар](project-docs/09-employee-sheets-integration.md), [бодит баталгаажуулалт](project-docs/10-sheets-verification.md). Локал URL/secret тохиргоотой холболт, QA хадгалалт, давхардал, retry-г шалгасан. Бодит арга хэмжээний checkbox-ууд хаалттай. Хуучин service account хувилбарыг энэ урсгалд ашиглахгүй.

[.env.example](.env.example) нь шинэ орчны загвар. [Apps Script холболтын зааврыг](project-docs/09-employee-sheets-integration.md) дагана. Локал холболтын тохиргоо хийгдсэн ч бүртгэл нээх эсэхийг хүснэгтийн checkbox шийднэ. Түлхүүрийг Git-д оруулахгүй. Ирцийн эцсийн хугацаа `2026-12-24T16:00:00+08:00`.

## Серверт ажиллуулах багц

```powershell
npm.cmd run build
npm.cmd run package:release
```

`.release/<build-id>/` дотор `server.js`, шаардлагатай серверийн файлууд, `.next/static`, `public` бэлтгэгдэнэ. `.env` файлууд болон зургийн том эхүүд багцад орохгүй. Багцын хавтсанд `PORT`, `HOSTNAME` тохируулаад `node server.js` ажиллуулна.

Windows дээрх багц нь тухайн платформын native хамааралтай. Linux серверт байрлуулах бол Linux build орчинд `npm ci`, `npm run build`, `npm run package:release`-ийг ажиллуулна.

Нийтлэхийн өмнө [дизайны хэрэгжилт ба үлдсэн шалгалтыг](project-docs/08-design-and-release-status.md) нягтална. Домэйн, HTTPS болон production нийтлэлт энэ репозиторт баталгаажуулагдаагүй.
