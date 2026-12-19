# 🍓 คู่มือติดตั้ง 43T Kiosk Portal บน Raspberry Pi + โดเมนฟรี (เปิดจากเน็ตคนอื่นได้)

โปรเจกต์นี้ถูกจัดระเบียบโฟลเดอร์ใหม่และปรับความเร็วทั้งฝั่งเซิร์ฟเวอร์ (Brotli/Gzip ใน RAM + ETag 304 + Async Upload) และฝั่งหน้าเว็บ (ฟอนต์ไม่บล็อกหน้าจอ, บีบอัดรูป WebP, ลดการรีเรนเดอร์ DOM) เพื่อให้ลื่นบน Raspberry Pi และเน็ตมือถือ 4G/5G

---

## 1. โครงสร้างโฟลเดอร์ใหม่

```text
43T/
├── package.json              # ข้อมูลโปรเจกต์ (รันได้ด้วย npm start)
├── server.js                 # ตัวเริ่มต้นเซิร์ฟเวอร์ (ชี้ไป server/index.js)
├── DEPLOY-RPI.md             # คู่มือนี้
├── server/
│   └── index.js              # HTTP Server ความเร็วสูง + ScanQR API + SSE + Cache
├── public/
│   └── index.html            # หน้าเมนูรวม (Hub) เปิดทุกเว็บได้ในคลิกเดียว
├── apps/
│   ├── christmas/            # 🎄 เปิดกล่องของขวัญคริสต์มาส
│   ├── scanqr/               # 📸 Photo Wall จอยักษ์ + หน้ามือถือส่งรูป + แอดมิน
│   ├── lanterns/             # 🏮 โคมลอยคำอธิษฐานปีใหม่ (Chromlong)
│   ├── heritage/             # 🏛️ ไทม์ไลน์ประวัติบริษัท (before)
│   └── temple/               # 🛕 นิทรรศการวัดอรุณราชวราราม (สไลด์อัตโนมัติช้าๆ)
├── data/
│   └── scanqr/
│       ├── posts.json        # ฐานข้อมูลข้อความ/รูปภาพ ScanQR
│       └── uploads/          # รูปเซลฟี่ที่ลูกค้าส่งเข้ามา
└── scripts/
    ├── setup-rpi.sh          # สคริปต์ติดตั้งบน Raspberry Pi + โดเมนฟรี (คำสั่งเดียวจบ)
    ├── show-url.sh           # สคริปต์เช็กสถานะและแสดงลิงก์สาธารณะ
    └── start-windows.bat     # เปิดทดสอบบน Windows
```

### ลิงก์เข้าใช้งานแต่ละเว็บ
| เว็บ | ลิงก์ใหม่ | ลิงก์เดิม (ยังใช้ได้) |
|---|---|---|
| 🏠 หน้าเมนูรวม | `/` | — |
| 🎄 เปิดกล่องของขวัญ | `/christmas/` | `/gift/` |
| 📸 ScanQR จอยักษ์ | `/scanqr/` | `/ScanQR/` |
| 📱 หน้ามือถือส่งรูป | `/scanqr/send.html` | `/ScanQR/send.html` |
| 🛡️ แอดมิน Photo Wall | `/scanqr/admin.html` | `/ScanQR/admin.html` |
| 🏮 โคมลอยปีใหม่ | `/lanterns/` | `/Chromlong/` |
| 🏛️ ไทม์ไลน์ประวัติบริษัท | `/heritage/` | `/before/` |
| 🛕 วัดอรุณ (สไลด์อัตโนมัติ) | `/temple/` | `/watarun/` |

---

## 2. นำโฟลเดอร์ `43T` ไปวางบน Raspberry Pi

เลือกวิธีที่สะดวก:
- **ผ่านคำสั่ง `scp` จาก Windows PowerShell:**
  ```powershell
  scp -r "C:\Users\SLE\Documents\43T\43T" pi@raspberrypi.local:~/kiosk-portal
  ```
  *(เปลี่ยน `pi@raspberrypi.local` เป็นชื่อผู้ใช้และ IP ของ Raspberry Pi ของคุณ)*
- หรือก๊อปปี้ผ่าน **WinSCP / FileZilla / แฟลชไดรฟ์** ไปไว้ที่ `/home/pi/kiosk-portal`

---

## 3. ติดตั้งด้วยคำสั่งเดียวบน Raspberry Pi (ได้โดเมนฟรี + ออนไลน์ 24 ชม.)

SSH เข้าไปใน Raspberry Pi แล้วรัน:

```bash
cd ~/kiosk-portal
chmod +x scripts/*.sh
./scripts/setup-rpi.sh
```

สคริปต์จะทำให้ครบอัตโนมัติ:
1. ตรวจสอบและติดตั้ง **Node.js 20 LTS** (หากยังไม่มี)
2. สร้าง **systemd service (`kiosk-portal`)** ให้เว็บรันเองทุกครั้งที่เปิดเครื่องหรือไฟดับแล้วติดใหม่
3. ให้เลือกวิธีเปิดโดเมนฟรี HTTPS สำหรับให้คนอื่นเปิดจากเน็ตมือถือ 4G/5G / Wi-Fi นอกบ้าน:

### ⭐ แนะนำ: เลือกข้อ `1) Tailscale Funnel`
- ได้ **โดเมนฟรีถาวร** เช่น `https://raspberrypi.tail12345.ts.net/`
- มี **HTTPS** อัตโนมัติ ทำให้กล้องมือถือในหน้า **ScanQR** เปิดถ่ายเซลฟี่ได้ทันที (เบราว์เซอร์มือถือบังคับ HTTPS สำหรับกล้อง)
- **คนนอก/ลูกค้าไม่ต้องลงแอป Tailscale** สแกน QR จากเน็ตมือถือ 4G/5G เปิดได้ทันที และไม่ต้องเปิด Port Router (ทะลุ CGNAT ของ AIS / True / 3BB ได้เลย)
- **ทำครั้งแรกครั้งเดียว:** หากสคริปต์ขึ้นลิงก์ให้เปิดสิทธิ์ HTTPS/Funnel ให้คลิกลิงก์นั้นใน Tailscale Admin Console เพื่อกด **Enable HTTPS & Funnel** แล้วรันซ้ำ:
  ```bash
  sudo tailscale funnel --bg 8080
  ```

### ☁️ ทางเลือกอื่น: `2) Cloudflare Quick Tunnel` หรือ `3) Cloudflare Named Tunnel`
- **ข้อ 2 (Quick Tunnel):** ไม่ต้องสมัครบัญชี ได้ลิงก์ฟรี `https://xxx.trycloudflare.com` ทันที (แต่ลิงก์จะสุ่มใหม่เมื่อรีบูต Pi)
- **ข้อ 3 (Named Tunnel):** ถ้ามีโดเมนฟรีของตัวเองผูกใน Cloudflare แล้ว นำ Token มาวางได้ทันที ลิงก์ถาวรและวิ่งผ่าน CDN Cloudflare

---

## 4. คำสั่งที่มีประโยชน์บน Raspberry Pi

```bash
# ดูลิงก์โดเมนฟรีและสถานะเซิร์ฟเวอร์
./scripts/show-url.sh

# ดู Log การทำงานแบบสดๆ
sudo journalctl -u kiosk-portal -f

# รีสตาร์ทเซิร์ฟเวอร์ (เช่น หลังแก้โค้ด)
sudo systemctl restart kiosk-portal

# เปลี่ยนรหัส PIN หน้าแอดมิน (ค่าเริ่มต้นคือ 2027)
SCANQR_ADMIN_PIN=9999 ./scripts/setup-rpi.sh --tunnel none
```

> **เคล็ดลับสำหรับจอ Kiosk 4K:** เปิดหน้า `/scanqr/` ด้วย **URL โดเมนฟรี HTTPS** (เช่น `https://ชื่อเครื่อง.ts.net/scanqr/`) เพื่อให้ QR Code ที่สร้างบนจอยักษ์ชี้ไปยังโดเมนฟรีโดยอัตโนมัติ ลูกค้าที่ใช้เน็ตมือถือ 4G/5G จะสแกนส่งรูปขึ้นจอได้ทันที!
