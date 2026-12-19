# ☁️ คู่มือฝากเว็บ 43T ฟรีถาวรบน Render.com (ครบทั้ง 5 เว็บ รวม ScanQR!)

ไม่ต้องเปิด Raspberry Pi ทิ้งไว้ และไม่ต้องมานั่งพิมพ์คำสั่งทุกวัน ได้โดเมนฟรี HTTPS ถาวรแบบ `https://ชื่อของคุณ.onrender.com/` ที่เปิดจากมือถือ 4G/5G ได้ทันที (เซิร์ฟเวอร์สิงคโปร์ ใกล้ไทย เร็วมาก!)

---

## ขั้นที่ 1: อัปโหลดโฟลเดอร์ `43T` ขึ้น GitHub (ทำครั้งเดียว)

1. สมัคร/ล็อกอิน [GitHub.com](https://github.com) → กด **`+` (มุมขวาบน) → New repository**
2. ตั้งชื่อ เช่น `43t-kiosk` → เลือก **Public** หรือ **Private** ก็ได้ → กด **Create repository**
3. เปิด **PowerShell** ในโฟลเดอร์ `C:\Users\SLE\Documents\43T\43T` แล้วรัน:
   ```powershell
   cd "C:\Users\SLE\Documents\43T\43T"
   git init
   git add .
   git commit -m "Deploy 43T Kiosk Portal"
   git branch -M main
   git remote add origin https://github.com/ชื่อผู้ใช้GitHubของคุณ/43t-kiosk.git
   git push -u origin main
   ```
   *(หรือถ้าไม่อยากใช้คำสั่ง git ก็อัปโหลดผ่านโปรแกรม GitHub Desktop ได้เลย)*

---

## ขั้นที่ 2: กด Deploy ฟรีบน Render.com (ไม่ต้องผูกบัตรเครดิต)

1. เข้า [Render.com](https://render.com) → กด **Get Started for Free** → ล็อกอินด้วย **GitHub**
2. กดปุ่ม **New +** (มุมขวาบน) → เลือก **Web Service** (หรือ **Blueprint** เพื่อให้ดึงค่าจาก `render.yaml` อัตโนมัติ)
3. เลือก Repository **`43t-kiosk`** ที่เพิ่งสร้าง
4. เช็กค่าให้ตรงนี้:
   - **Region:** `Singapore (Southeast Asia)` *(ใกล้ไทย โหลดเร็วสุด!)*
   - **Runtime:** `Node`
   - **Build Command:** *(เว้นว่างไว้)*
   - **Start Command:** `npm start`
   - **Instance Type:** `Free`
   - **Environment Variable (ถ้าอยากเปลี่ยนรหัสแอดมิน):** `SCANQR_ADMIN_PIN` = `2027`
5. กด **Deploy Web Service** → รอประมาณ 1 นาทีจนขึ้น **Live**!

### ลิงก์ถาวรที่ได้ทันที (เช่น `https://kiosk-portal-43t.onrender.com`):
- 🏠 หน้าเมนูรวม: `https://โดเมนของคุณ.onrender.com/`
- 🛕 วัดอรุณ (สไลด์ช้าอัตโนมัติ): `https://โดเมนของคุณ.onrender.com/temple/`
- 🎄 เปิดกล่องของขวัญ: `https://โดเมนของคุณ.onrender.com/christmas/`
- 📸 ScanQR จอยักษ์: `https://โดเมนของคุณ.onrender.com/scanqr/`
- 📱 หน้ามือถือส่งรูป: `https://โดเมนของคุณ.onrender.com/scanqr/send.html`
- 🛡️ แอดมิน (PIN `2027`): `https://โดเมนของคุณ.onrender.com/scanqr/admin.html`
- 🏮 โคมลอยปีใหม่: `https://โดเมนของคุณ.onrender.com/lanterns/`
- 🏛️ ประวัติบริษัท: `https://โดเมนของคุณ.onrender.com/heritage/`

---

## ขั้นที่ 3 (แนะนำมาก!): ทำให้เว็บตื่นตลอด 24 ชม. ฟรี (ไม่หลับหลัง 15 นาที)

แผนฟรีของ Render จะพักเครื่องถ้าไม่มีคนเข้า 15 นาที — แก้ให้ตื่นตลอดเวลาฟรีๆ ด้วย [UptimeRobot](https://uptimerobot.com) หรือ [cron-job.org](https://cron-job.org):
1. สมัครฟรีที่ [cron-job.org](https://cron-job.org) (หรือ UptimeRobot)
2. สร้าง Monitor / Cronjob ยิงไปที่:
   `https://โดเมนของคุณ.onrender.com/healthz`
3. ตั้งความถี่ทุก **10 นาที** (หรือ 5 นาที) → แค่นี้เว็บก็ตื่นพร้อมใช้งานตลอด 24 ชม. โหลดปุ๊บติดปั๊บครับ!
