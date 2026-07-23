# ร้านค้านักเตะ (MODCOM CUP 2026)

> ชื่อที่แสดงผลคือ **"ร้านค้านักเตะ"** (เปลี่ยนเมื่อ 2026-07-23) — ชื่อ repo
> `modcom-soccer-merchant` และ identifier ภายในโค้ดยังคงเดิม

เว็บแดชบอร์ดสำหรับกิจกรรม ice-breaking / สันทนาการของมหาวิทยาลัย —
นักศึกษาเลือกดูการ์ด "นักฟุตบอล" ที่วางขาย จัดกลุ่มตามประเทศ เมื่อซื้อ
การ์ดใบใดใบหนึ่ง การ์ดนั้นจะถูกนำออกจากกอง และราคาของการ์ด**ที่เหลือ**
ในประเทศนั้นจะปรับขึ้น ธีมภาพอ้างอิงการเปิดแพ็ก (pack-opening) และหน้า
จัดทีมแบบ FIFA/PES

ใช้งานแบบ **kiosk จอเดียว** — โน้ตบุ๊ก/โปรเจกเตอร์เครื่องเดียว ควบคุมโดย
ผู้ดำเนินกิจกรรม ทุกอย่างอยู่ใน React state + mirror ลง `localStorage`

มี **2 โหมด**: โหมดออฟไลน์ (ค่าเริ่มต้น — ไม่มีการเชื่อมต่อเครือข่ายใด ๆ
เลย) และโหมด "sync จาก Sheet" (ทางเลือก, อ่านอย่างเดียว — ยิง HTTP GET
ดึง CSV จาก Google Sheet "หลังบ้านเศรษฐี" ของทีมเพื่อนโดยตรงผ่าน gviz
export (`docs.google.com`) มา sync สถานะ "ขายแล้ว/คงเหลือ" ของการ์ด ราคา
ยังคำนวณสดจาก `pricing.js` เหมือนเดิม) ดูรายละเอียดเต็มใน `CLAUDE.md` §12

> 📄 **สเปกฉบับเต็ม** (กติกา, โมเดลข้อมูล, ทิศทางดีไซน์, เฟสการพัฒนา,
> สถานะปัจจุบัน) อยู่ใน [`CLAUDE.md`](./CLAUDE.md) — อ่านไฟล์นั้นก่อนแก้โค้ด

## เทคสแตก

- **React 19** + **Vite 8** — SPA, ไม่มี backend ของตัวเอง (โหมด sync ที่เป็นทางเลือกยิง GET ไปอ่าน CSV จาก Google Sheet ของทีมเพื่อนโดยตรงเท่านั้น)
- **Tailwind CSS v4** (ผ่าน `@tailwindcss/vite`) — layout/styling
- **Framer Motion** — แอนิเมชันสไตล์ FIFA (card reveal, buy flash, price tween)
- **flag-icons** — ธง SVG (MIT) ของ 10 ประเทศ
- **oxlint** — linter

## เริ่มต้นใช้งาน

ต้องมี **Node.js 18+**

```bash
npm install        # ติดตั้ง dependencies
npm run dev        # รัน dev server (http://localhost:5173)
npm run build      # build production ลงโฟลเดอร์ dist/
npm run preview    # พรีวิว build
npm run lint       # ตรวจโค้ดด้วย oxlint
npm run test       # รันเทสต์ (vitest) ของ pricing.js + reducer
```

### ตั้งค่าโหมด sync จาก Sheet (ทางเลือก)

ไม่จำเป็นสำหรับโหมดออฟไลน์ปกติ ต้องตั้งค่าเฉพาะถ้าอยากเปิดปุ่ม "🔄
ซิงก์จาก Sheet" เพื่อดูข้อมูลจาก Google Sheet ของทีมเพื่อนแบบ read-only:

```bash
cp .env.example .env.local   # แล้วใส่ VITE_SHEET_ID (ID ของ Google Sheet)
```

`VITE_SHEET_ID` = ส่วนของ URL ชีตที่อยู่ระหว่าง `/d/` กับ `/edit`
`.env.local` ไม่ถูก commit เข้า git (อยู่ใน `.gitignore`) — repo นี้เป็น
public ห้าม hardcode ID จริงลงในโค้ด

## Deploy ขึ้นเว็บ (Netlify)

เปิดเว็บจากคอมเครื่องไหนก็ได้โดยไม่ต้องรัน `localhost` — repo มี
`netlify.toml` + `public/_redirects` พร้อมแล้ว **วิธี A** (แนะนำ): import
repo จาก GitHub เข้า <https://app.netlify.com> → auto-deploy ทุกครั้งที่
push `main` · **วิธี B**: `npm run build` แล้วลากโฟลเดอร์ `dist/` ไปวางที่
<https://app.netlify.com/drop> ดูขั้นตอนเต็ม + คำเตือน `VITE_SHEET_ID`
(build-time = เปิด ID ชีตสู่สาธารณะ) ใน [`DEPLOY.md`](./DEPLOY.md)

## โครงสร้างโปรเจกต์

```
src/
  App.jsx                     สลับหน้า CountrySelect / SquadView (ครอบด้วย ErrorBoundary + StageFrame) + จุดเดียวที่เรียก useSyncMode/useSoccerDashboard + จำประเทศที่เลือกใน localStorage
  config.js                   อ่าน VITE_GOOGLE_APPS_SCRIPT_URL จาก env (ไม่ใช้งานแล้ว — sync เปลี่ยนไปอ่าน CSV ตรงผ่าน sheetSource.js)
  pages/
    CountrySelect.jsx         กริด 10 ประเทศ (หัวข้อ "ร้านค้านักเตะ") + สถานะราคา/คงเหลือของแต่ละประเทศ + ข้อมูล sheet (โหมด sync)
    SquadView.jsx             จัดวางแบบสนาม (FW/MF/DF/GK) ต่อประเทศ + auto-fit ให้พอดี 1 จอ
  components/
    StageFrame.jsx            ล็อกทั้งแอปในเวทีคงที่ 1920×1080 แล้ว transform สเกลแยกแกนให้เต็ม viewport (กด F11 = เต็มจอไม่มีแถบ ไม่ครอปโลโก้)
    PlayerCard.jsx            การ์ดเดี่ยว: กรอบ Canva + overlay ธง/ราคา/ปุ่มซื้อ/ตรา SOLD OUT (รองรับ readOnly)
    PriceTicker.jsx           tween นับราคาแบบ rAF
    ZoomControl.jsx           ปุ่มซูม UI (−/+)
    SyncModeToggle.jsx        ปุ่มสลับโหมดออฟไลน์/sync
    SyncStatusBar.jsx         แถบบอกความสดของข้อมูล sync (แดงเมื่อ stale)
    ErrorBoundary.jsx         กันจอขาวถ้า state/render พัง มีปุ่มกู้คืน
  data/
    countries.seed.js         roster เริ่มต้น 11 นักเตะ/ประเทศ (ชื่อ placeholder รอของจริง)
    countryMeta.js            label + รหัสธง flag-icons ต่อประเทศ
  lib/
    pricing.js                ตรรกะราคา pure: currentPrice, buyPlayer, cancelPlayer, ...
    pricing.test.js           เทสต์ vitest ของ pricing.js + reducer
    sheetSource.js            SHEET_CSV_URL + CSV parser + parsePlayerSheet (อ่านแท็บ "แยกนักเตะ" ของชีตเพื่อน)
    sheetSource.test.js       เทสต์ vitest ของ parsePlayerSheet (fixture จริงจากชีต)
    useSoccerDashboard.js     app state (useReducer) + mirror localStorage (เฉพาะ roster) + poll CSV จาก Sheet (read-only, แยก state)
    useUiScale.js             hook ค่าซูม UI เก็บใน localStorage
    useSyncMode.js            hook โหมดออฟไลน์/sync เก็บใน localStorage
assets/design/                PNG ต้นฉบับจาก Canva (bg, กรอบการ์ด)
public/design/                สำเนา asset ที่ Vite เสิร์ฟจริง
public/_redirects             SPA fallback สำหรับ Netlify (กัน 404 เวลา refresh route ลูก)
netlify.toml                  config deploy Netlify (build = npm run build, publish = dist)
.env.example                  template ตัวแปร env (ID จริงอยู่ใน .env.local ที่ไม่ commit)
DEPLOY.md                     คู่มือ deploy ขึ้น Netlify (2 วิธี)
```

## กติกาสำคัญ (สรุปย่อ — ดูเต็มใน CLAUDE.md)

- 10 ประเทศ ประเทศละ 11 การ์ด (FW 3, MF 3, DF 4, GK 1)
- ราคา = `basePrice + step * soldCount` คำนวณ**แยกตามประเทศ** (เริ่ม 200, step 200)
- ซื้อ 1 ใบ → การ์ดนั้นออกจากกอง + ราคาที่เหลือในประเทศนั้นขึ้น 200
- แต่ละประเทศเป็นอิสระต่อกันโดยสมบูรณ์

## Workflow การร่วมพัฒนา (repo นี้เป็น public)

repo เป็น **public** — เพื่อนร่วมทีม clone ได้เลย ส่วนการส่งงานกลับมาให้ merge:

```bash
git clone https://github.com/korat123/modcom-soccer-merchant.git
cd modcom-soccer-merchant
git checkout -b feature/ชื่อฟีเจอร์      # แยก branch เสมอ อย่าแก้บน main ตรง ๆ
# ...แก้โค้ด...
git commit -am "อธิบายสิ่งที่แก้"
git push origin feature/ชื่อฟีเจอร์
```

จากนั้นเปิด **Pull Request** บน GitHub มาที่ branch `main` เจ้าของ repo
(korat123) จะรีวิวแล้ว merge ให้

> ถ้าอยาก push branch ตรงเข้า repo นี้ (ไม่ต้อง fork) เจ้าของ repo ต้อง
> เพิ่มคุณเป็น **collaborator** ก่อน (Settings → Collaborators) ถ้ายังไม่ได้
> เพิ่ม ให้ **fork** repo นี้ไปที่บัญชีตัวเองแล้วเปิด PR ข้าม fork แทน

## หมายเหตุ

- ชื่อ/รูปนักเตะตอนนี้เป็น **placeholder** (`FW 1`, `DF 2`, ...) รอไฟล์จริง
  ภายหลังแล้วค่อยสลับเข้าไป
- ระบบหลังบ้าน Google Sheet ของอีกทีม (`modcom-monopoly-dashboard`) เป็น
  **คนละระบบ แยกจาก repo นี้โดยสิ้นเชิง** — ตั้งแต่ 2026-07-19 แอปนี้
  **อ่านได้อย่างเดียว** (HTTP GET เท่านั้น ผ่านโหมด sync ที่เป็นทางเลือก)
  **ห้ามเขียน/แก้ไข/ส่งข้อมูลกลับไปยัง Sheet นั้นเด็ดขาด** — ดูหมายเหตุ
  เต็มใน `CLAUDE.md` §12
