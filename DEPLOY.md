# วิธี Deploy "ร้านค้านักเตะ" ขึ้นเว็บ (Netlify)

เป้าหมาย: เปิดเว็บจากคอมเครื่องไหนก็ได้โดยไม่ต้องติดตั้ง Node/รัน `localhost`
เผื่อคอมหลักมีปัญหาในวันงาน จะได้ใช้เครื่องคนอื่นเข้าเว็บได้เลย

repo นี้เป็น **public** อยู่แล้ว (`github.com/korat123/modcom-soccer-merchant`)
และมี `netlify.toml` + `public/_redirects` เตรียมไว้ให้พร้อม deploy

> 💡 **ใช้เบราว์เซอร์ไหนก็ได้** — ทุกขั้นตอนทำบนเว็บ <https://app.netlify.com>
> ไม่ผูกกับ Chrome เลย ถ้าล็อกอิน Netlify ไว้ใน **Microsoft Edge** แล้ว
> เปิด Edge ทำได้ทันทีตามคู่มือนี้

---

## วิธี A — Import จาก GitHub (แนะนำ, auto-deploy)

เหมาะสุด: แก้โค้ดแล้ว push ทีไร Netlify build ใหม่ให้เองอัตโนมัติ
(ต้อง push โค้ดขึ้น GitHub branch `main` ก่อน — รอบนี้ commit + push ให้เรียบร้อยแล้ว)

1. เปิด <https://app.netlify.com> แล้วล็อกอิน (สมัครฟรีด้วยบัญชี GitHub ได้เลย)
2. กด **Add new site → Import an existing project → Deploy with GitHub**
3. เลือก repo **`modcom-soccer-merchant`**
   - Netlify จะอ่าน `netlify.toml` เอง: build command = `npm run build`, publish = `dist`
   - ไม่ต้องตั้งค่าอะไรเพิ่มในหน้านี้ กด **Deploy** ได้เลย
4. รอ build เสร็จ (~1 นาที) จะได้ URL แบบ `https://<ชื่อสุ่ม>.netlify.app`
   - เปลี่ยนชื่อได้ที่ **Site configuration → Change site name**

หลังจากนี้ ทุกครั้งที่ push ขึ้น branch `main` Netlify จะ **build ใหม่ให้อัตโนมัติ**

---

## วิธี B — ลากโฟลเดอร์ `dist/` ไปวาง (ไม่ต้องผูก GitHub)

เหมาะกรณี: อยากได้เว็บเร็ว ๆ ครั้งเดียว ไม่ต้องการ auto-deploy

1. ที่เครื่องที่มีโค้ด: รัน `npm install` แล้ว `npm run build` → ได้โฟลเดอร์ `dist/`
2. เปิด <https://app.netlify.com/drop>
3. ลากโฟลเดอร์ `dist/` ทั้งอันไปวางในหน้านั้น → ได้ URL ทันที

> ข้อจำกัด: วิธีนี้ **ไม่ auto-deploy** — แก้โค้ดแล้วต้อง build + ลากวางใหม่เอง

---

## (ทางเลือก) เปิดโหมด "ซิงก์จาก Sheet" บนเว็บที่ deploy

ถ้าอยากให้ปุ่ม **🔄 ซิงก์จาก Sheet** ใช้งานได้บนเว็บ (ดึงยอดขายจริงจากชีต):

1. ไปที่ **Site configuration → Environment variables → Add a variable**
2. ตั้ง `VITE_SHEET_ID` = ID ของ Google Sheet "หลังบ้านเศรษฐี"
   (ส่วนที่อยู่ระหว่าง `/d/` กับ `/edit` ใน URL ของชีต)
3. กด **Trigger deploy → Deploy site** (build ใหม่ให้ค่า env มีผล)

> ⚠️ **ข้อควรรู้เรื่องความเป็นส่วนตัว**: `VITE_SHEET_ID` เป็น build-time variable
> จะถูกฝังลงใน bundle ของเว็บสาธารณะ = ใครเปิด DevTools ก็เห็น ID ชีตได้ และ
> ดึง CSV ของชีตเพื่อนได้ (ชีตนั้นตั้ง "anyone with link" อยู่แล้ว) ถ้าไม่อยาก
> เปิดเผย ID สู่สาธารณะ **ไม่ต้องตั้ง env นี้** — แอปยังใช้งานเต็มรูปแบบใน
> **โหมดออฟไลน์** (ปุ่ม sync จะ disabled เฉย ๆ) ซึ่งเพียงพอสำหรับการขายการ์ดสดหน้างาน

การอ่านชีตเป็น **HTTP GET อ่านอย่างเดียว** ผ่าน gviz CSV (`docs.google.com`) เหมือนตอนรัน
localhost ทุกประการ — ไม่มีการเขียนกลับไปยังชีตใด ๆ

---

## ทางเลือกอื่น

- **Vercel**: import repo แบบเดียวกับวิธี A, framework preset = Vite, ตั้ง env `VITE_SHEET_ID` ได้เหมือนกัน
