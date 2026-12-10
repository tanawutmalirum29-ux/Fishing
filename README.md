# Cast Club

เกมตกปลาภาษาไทยจาก `fishingWHT.zip` เล่นด้วยเมาส์ ปุ่ม Space หรือหน้าจอสัมผัส เลือกแหล่งน้ำได้ 13 แห่ง แล้วเย่อปลาให้ตรงกับแถบสีเขียว ปลาที่จับได้จะเข้าคลังและบันทึกสถิติในพิพิธภัณฑ์

## เล่นบนเครื่อง

เปิดเทอร์มินัลที่โฟลเดอร์นี้แล้วรัน `python3 -m http.server 3000` จากนั้นเปิด `http://localhost:3000/` เกมใช้ HTML, CSS และ JavaScript modules ภาพ ฟอนต์ และเสียงพร้อมใช้งานโดยไม่ต้องมีขั้นตอน build

เกมเก็บข้อมูลใน `localStorage` เซฟเดิมบนเบราว์เซอร์และ origin เดียวกันใช้ต่อได้ ทั้งเงิน ปลา เควส และสถิติ ลิงก์เดิม `indexตกปลา.html` จะเปิดหน้าท่าตกปลาใหม่

แตะรูปลำโพงเพื่อเปิดหรือปิดเสียง ปรับความดัง เสียงน้ำ และการเคลื่อนไหวได้ในเมนูรูปนักตกปลามุมขวาบน เกมเปิดให้เล่นแบบผู้เล่นรับเชิญ ส่วนการเข้าสู่ระบบด้วย Google ใช้การตั้งค่า Firebase ใน `auth.js`

## ทดสอบ

GitHub Actions เริ่มทดสอบใน Chromium เมื่อ push เข้า `main` และสั่งรันซ้ำได้ในแท็บ Actions ชุดทดสอบครอบคลุมการตกปลา การเย่อซ้ำ คลังและพิพิธภัณฑ์ เซฟเดิม เสียง และหน้าจอมือถือ

```sh
python3 -m pip install "playwright==1.56.0"
python3 -m playwright install chromium
python3 -m unittest discover -s tests -v
```

บนเครื่องที่มี Chromium อยู่แล้ว กำหนด `CHROMIUM_EXECUTABLE` เป็นพาธของเบราว์เซอร์เพื่อใช้กับชุดทดสอบได้

ฟอนต์ Kanit, Archivo Black และชุดไอคอน Bootstrap Icons มีไฟล์สัญญาอนุญาตอยู่ใน `assets/fonts/`

## Deploy บน Cloudflare Pages

โปรเจกต์นี้เป็น static HTML/CSS/JavaScript ไม่ต้องใช้เซิร์ฟเวอร์แอปหรือ build framework และไม่ต้องติดตั้ง npm dependencies

1. เปิด [Cloudflare Dashboard](https://dash.cloudflare.com/) > **Workers & Pages** > **Create** > **Pages** > **Connect to Git** แล้วเลือก `tanawutmalirum29-ux/Fishing`
2. ตั้งค่าดังนี้:

   | Cloudflare Pages | ค่า |
   | --- | --- |
   | Framework preset | None |
   | Production branch | `main` |
   | Root directory | `/` (ค่าเริ่มต้นของ repository) |
   | Build command | `node scripts/build-pages.mjs` |
   | Build output directory | `dist` |
   | Environment variables | ไม่จำเป็น |

3. เริ่ม deploy แล้วเปิดลิงก์ `*.pages.dev` ที่ Cloudflare จัดให้ เมื่อมีการ push เข้า `main` Cloudflare Pages จะ deploy อัตโนมัติหากเปิด Git integration และ automatic production deployments

สคริปต์ build จะคัดลอกเฉพาะไฟล์เกม HTML/JS/CSS และโฟลเดอร์ `assets` ลง `dist/` และตรวจสอบลิงก์ไฟล์ภายในหน้าหลักก่อน deploy โดยไม่เผยแพร่ `tests/`, `.github/` หรือ README เป็น asset ของเว็บ

ทดลอง build ในเครื่องได้ด้วยคำสั่ง:

```sh
node scripts/build-pages.mjs
python3 -m http.server 3000 --directory dist
```

ถ้ามี Cloudflare Pages project อยู่แล้วและต้องการอัปโหลดเอง สามารถใช้ `npx wrangler pages deploy dist --project-name <ชื่อโปรเจกต์ใน Cloudflare>` หลังจาก build เสร็จ (ต้องล็อกอิน Wrangler ก่อน) หรือแก้ค่า build/output ของ Pages project เดิมให้ตรงกับตารางด้านบน

**หมายเหตุ:** ข้อมูลเกมเก็บอยู่ใน `localStorage` ของแต่ละ origin เมื่อเปลี่ยนจากโดเมนเดิมเป็นโดเมน Cloudflare ข้อมูลเซฟจะไม่ย้ายตามเอง การเข้าสู่ระบบ Google ยังไม่เปิดใช้งานเพราะค่า Firebase ใน `auth.js` ยังว่างอยู่ แต่โหมด Guest เล่นได้ตามปกติ

## Cloudflare Workers (รวม Preview)

หากใช้ Workers Builds แทน Pages ให้ตั้ง Root directory เป็นค่าเริ่มต้น, Build command เป็น `node scripts/build-pages.mjs` (หรือเว้นว่างเพื่อใช้ Wrangler custom build), Deploy command สำหรับ production เป็น `npx wrangler deploy` และสำหรับ preview เป็น `npx wrangler preview` ตามการตั้งค่า Cloudflare. ไฟล์ `wrangler.jsonc` กำหนด static assets จาก `dist` และเปิด `previews` แล้ว ชื่อ Worker เริ่มต้นคือ `fishing`; หากชื่อใน Dashboard ต่างกัน ให้ปรับ `name` ให้ตรงกัน. ไม่ต้องตั้ง Pages output directory ใน Workers.
