#!/usr/bin/env bash
# ==============================================================================
# Raspberry Pi 24/7 Setup + Free Public HTTPS Domain (Tailscale Funnel / Cloudflare)
# Usage:
#   chmod +x scripts/*.sh
#   ./scripts/setup-rpi.sh
# Optional flags:
#   PORT=8080 SCANQR_ADMIN_PIN=2027 ./scripts/setup-rpi.sh --tunnel tailscale
#   ./scripts/setup-rpi.sh --tunnel cloudflare-quick
#   ./scripts/setup-rpi.sh --tunnel cloudflare-named
#   ./scripts/setup-rpi.sh --tunnel none
# ==============================================================================

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
APP_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
APP_USER="$(whoami)"
PORT="${PORT:-8080}"
ADMIN_PIN="${SCANQR_ADMIN_PIN:-2027}"
SERVICE_NAME="kiosk-portal"
TUNNEL_MODE=""

while [[ $# -gt 0 ]]; do
  case "$1" in
    --tunnel)
      TUNNEL_MODE="${2:-}"
      shift 2
      ;;
    --port)
      PORT="${2:-8080}"
      shift 2
      ;;
    --pin)
      ADMIN_PIN="${2:-2027}"
      shift 2
      ;;
    *)
      shift
      ;;
  esac
done

echo "===================================================================="
echo "  🍓 ติดตั้ง 43T Kiosk Portal บน Raspberry Pi (เปิดอัตโนมัติ 24 ชม.)"
echo "===================================================================="
echo "  โฟลเดอร์ : ${APP_DIR}"
echo "  ผู้ใช้    : ${APP_USER}"
echo "  พอร์ต    : ${PORT}"
echo "  Admin PIN: ${ADMIN_PIN}"
echo ""

# ------------------------------------------------------------------------------
# 0. Ensure local hostname resolves cleanly (prevents sudo DNS warnings)
# ------------------------------------------------------------------------------
CURR_HOST="$(hostname)"
if [[ -n "${CURR_HOST}" ]] && ! grep -qE "127\.0\.1\.1[[:space:]]+${CURR_HOST}(\b|$)" /etc/hosts 2>/dev/null; then
  echo "127.0.1.1 ${CURR_HOST}" | sudo tee -a /etc/hosts >/dev/null || true
fi

# ------------------------------------------------------------------------------
# 1. Ensure Node.js >= 18 is installed (required for ScanQR API + SSE + Brotli)
# ------------------------------------------------------------------------------
install_nodejs() {
  echo "[1/4] ไม่พบ Node.js >= 18 กำลังติดตั้ง Node.js 20 LTS..."
  sudo apt-get update -y
  sudo apt-get install -y ca-certificates curl gnupg
  curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
  sudo apt-get install -y nodejs
}

if command -v node >/dev/null 2>&1; then
  NODE_MAJOR="$(node -v | sed -E 's/^v([0-9]+).*/\1/')"
  if [[ "${NODE_MAJOR}" -lt 18 ]]; then
    install_nodejs
  else
    echo "[1/4] พบ Node.js $(node -v) แล้ว -> พร้อมใช้งาน"
  fi
else
  install_nodejs
fi

NODE_BIN="$(command -v node)"

# ------------------------------------------------------------------------------
# 2. Stop legacy christmas-kiosk service if it exists
# ------------------------------------------------------------------------------
if systemctl list-unit-files | grep -q '^christmas-kiosk\.service'; then
  echo "[INFO] พบ service เก่า christmas-kiosk -> ปิดใช้งานเพื่อไม่ให้พอร์ตชนกัน"
  sudo systemctl disable --now christmas-kiosk 2>/dev/null || true
fi

# ------------------------------------------------------------------------------
# 3. Create & start systemd service for Kiosk Portal
# ------------------------------------------------------------------------------
SERVICE_FILE="/etc/systemd/system/${SERVICE_NAME}.service"
echo "[2/4] สร้าง systemd service (${SERVICE_FILE})..."

sudo tee "${SERVICE_FILE}" >/dev/null <<EOF
[Unit]
Description=43T Interactive Kiosk Portal (Node.js Fast Server)
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=${APP_USER}
WorkingDirectory=${APP_DIR}
Environment=NODE_ENV=production
Environment=PORT=${PORT}
Environment=SCANQR_ADMIN_PIN=${ADMIN_PIN}
ExecStart=${NODE_BIN} ${APP_DIR}/server/index.js
Restart=always
RestartSec=3
MemoryMax=256M

[Install]
WantedBy=multi-user.target
EOF

echo "[3/4] เปิดใช้งาน Auto-start เมื่อเปิดเครื่องหรือไฟดับแล้วติดใหม่..."
sudo systemctl daemon-reload
sudo systemctl enable "${SERVICE_NAME}"
sudo systemctl restart "${SERVICE_NAME}"
sync

sleep 1
if ! sudo systemctl is-active --quiet "${SERVICE_NAME}"; then
  echo "[ERROR] เซิร์ฟเวอร์เริ่มไม่สำเร็จ ดู log ได้ด้วย: sudo journalctl -u ${SERVICE_NAME} -n 30"
  exit 1
fi

echo "✅ เซิร์ฟเวอร์รันสำเร็จที่ http://localhost:${PORT}/"
echo ""

# ------------------------------------------------------------------------------
# 4. Configure Public Free HTTPS Domain (works on 4G/5G & other Wi-Fi!)
# ------------------------------------------------------------------------------
if [[ -z "${TUNNEL_MODE}" ]]; then
  echo "[4/4] เลือกวิธีเปิดเว็บให้คนอื่นเข้าผ่านเน็ตมือถือ/เน็ตนอกบ้าน (โดเมนฟรี HTTPS):"
  echo "  1) Tailscale Funnel  (แนะนำ! โดเมนฟรีถาวร https://ชื่อเครื่อง.ts.net ไม่ต้องผูกบัตร)"
  echo "  2) Cloudflare Quick  (ฟรีทันทีไม่ต้องสมัคร ได้ https://xxx.trycloudflare.com แต่เปลี่ยนตอนรีบูต)"
  echo "  3) Cloudflare Named  (กรณีมีโดเมนฟรีของตัวเองผูกใน Cloudflare แล้ว ใส่ Token ได้เลย)"
  echo "  4) ข้ามไปก่อน        (ใช้เฉพาะ Wi-Fi / LAN วงเดียวกัน)"
  echo ""
  read -r -p "เลือกหมายเลข [1-4] (ค่าเริ่มต้น 1): " CHOICE
  case "${CHOICE:-1}" in
    1) TUNNEL_MODE="tailscale" ;;
    2) TUNNEL_MODE="cloudflare-quick" ;;
    3) TUNNEL_MODE="cloudflare-named" ;;
    *) TUNNEL_MODE="none" ;;
  esac
fi

setup_tailscale_funnel() {
  echo ""
  echo ">>> กำลังติดตั้ง/ตั้งค่า Tailscale Funnel (โดเมนฟรีถาวร *.ts.net)..."
  if ! command -v tailscale >/dev/null 2>&1; then
    curl -fsSL https://tailscale.com/install.sh | sh
  fi

  sudo systemctl enable --now tailscaled

  if ! tailscale status >/dev/null 2>&1; then
    echo ""
    echo "👉 กรุณาเปิดลิงก์ด้านล่างบนมือถือ/คอม เพื่อล็อกอิน Tailscale (ใช้บัญชี Google ฟรี):"
    sudo tailscale up
  fi

  echo ">>> เปิดใช้งาน Tailscale Funnel พอร์ต ${PORT} (ทำงานเบื้องหลังถาวรแม้รีบูต Pi)..."
  if ! sudo tailscale funnel --bg "${PORT}"; then
    echo ""
    echo "⚠️  หากขึ้นข้อความให้เปิดสิทธิ์ Funnel:"
    echo "   1. แตะลิงก์ที่แสดงด้านบน (Tailscale Admin Console) เพื่อกด Enable HTTPS & Funnel (ทำครั้งเดียว)"
    echo "   2. จากนั้นรันคำสั่งนี้อีกครั้ง: sudo tailscale funnel --bg ${PORT} && sync"
    return 0
  fi

  # Flush Tailscale state & systemd units to SD card immediately to prevent corruption on power loss
  sync

  TS_DNS="$(tailscale status --json 2>/dev/null | node -e "const d=JSON.parse(require('fs').readFileSync(0,'utf8')); console.log((d.Self&&d.Self.DNSName||'').replace(/\.$/,''));" 2>/dev/null || true)"
  echo ""
  echo "===================================================================="
  echo "  🎉 สำเร็จ! เว็บออนไลน์บนโดเมนฟรีถาวรแล้ว (เปิดจากเน็ตไหนก็ได้!)"
  echo "===================================================================="
  if [[ -n "${TS_DNS}" ]]; then
    echo "  🏠 หน้าเมนูรวม      : https://${TS_DNS}/"
    echo "  🎄 เปิดกล่อง        : https://${TS_DNS}/christmas/"
    echo "  📸 ScanQR จอยักษ์   : https://${TS_DNS}/scanqr/"
    echo "  📱 หน้ามือถือส่งรูป : https://${TS_DNS}/scanqr/send.html"
    echo "  🛡️  แอดมิน (PIN ${ADMIN_PIN}): https://${TS_DNS}/scanqr/admin.html"
    echo "  🏮 โคมลอยปีใหม่     : https://${TS_DNS}/lanterns/"
    echo "  🏛️  ประวัติบริษัท    : https://${TS_DNS}/heritage/"
    echo "  🛕 วัดอรุณ (Temple) : https://${TS_DNS}/temple/"
  else
    echo "  เช็กโดเมนของคุณได้ด้วยคำสั่ง: ./scripts/show-url.sh"
  fi
  echo "===================================================================="
}

install_cloudflared() {
  if command -v cloudflared >/dev/null 2>&1; then
    return 0
  fi
  echo ">>> กำลังติดตั้ง cloudflared..."
  ARCH="$(dpkg --print-architecture)"
  case "${ARCH}" in
    arm64|aarch64) CF_DEB="cloudflared-linux-arm64.deb" ;;
    armhf|armv7l)  CF_DEB="cloudflared-linux-armhf.deb" ;;
    amd64|x86_64)  CF_DEB="cloudflared-linux-amd64.deb" ;;
    *)             CF_DEB="cloudflared-linux-arm.deb" ;;
  esac
  curl -fsSL -o /tmp/cloudflared.deb "https://github.com/cloudflare/cloudflared/releases/latest/download/${CF_DEB}"
  sudo dpkg -i /tmp/cloudflared.deb
  rm -f /tmp/cloudflared.deb
}

setup_cloudflare_quick() {
  echo ""
  echo ">>> กำลังตั้งค่า Cloudflare Quick Tunnel (*.trycloudflare.com)..."
  install_cloudflared
  CF_BIN="$(command -v cloudflared)"

  sudo tee /etc/systemd/system/kiosk-quick-tunnel.service >/dev/null <<EOF
[Unit]
Description=Cloudflare Quick Tunnel for 43T Kiosk Portal
After=network-online.target ${SERVICE_NAME}.service
Wants=network-online.target

[Service]
Type=simple
User=${APP_USER}
ExecStart=${CF_BIN} tunnel --no-autoupdate --url http://127.0.0.1:${PORT}
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
EOF

  sudo systemctl daemon-reload
  sudo systemctl enable --now kiosk-quick-tunnel
  echo ">>> รอรับลิงก์ฟรีจาก Cloudflare สักครู่..."
  sleep 4
  CF_URL="$(sudo journalctl -u kiosk-quick-tunnel -n 40 --no-pager | grep -oE 'https://[a-z0-9-]+\.trycloudflare\.com' | tail -n 1 || true)"
  echo ""
  echo "===================================================================="
  echo "  🎉 Cloudflare Quick Tunnel พร้อมใช้งานแล้ว!"
  if [[ -n "${CF_URL}" ]]; then
    echo "  🌐 ลิงก์สาธารณะ : ${CF_URL}/"
    echo "  📸 ScanQR      : ${CF_URL}/scanqr/"
  else
    echo "  ดูลิงก์ได้ด้วยคำสั่ง: ./scripts/show-url.sh"
  fi
  echo "===================================================================="
}

setup_cloudflare_named() {
  echo ""
  echo ">>> กำลังตั้งค่า Cloudflare Named Tunnel (โดเมนของตัวเอง)..."
  install_cloudflared
  read -r -p "วาง Cloudflare Tunnel Token ที่ก๊อปมาจาก Zero Trust Dashboard: " CF_TOKEN
  if [[ -z "${CF_TOKEN}" ]]; then
    echo "[SKIP] ไม่ได้ระบุ Token สามารถรันทีหลังได้: sudo cloudflared service install <TOKEN>"
    return 0
  fi
  sudo cloudflared service install "${CF_TOKEN}"
  echo "✅ ติดตั้ง Cloudflare Named Tunnel เรียบร้อย! ตั้ง Public Hostname ชี้ไปที่ http://127.0.0.1:${PORT}"
}

case "${TUNNEL_MODE}" in
  tailscale)        setup_tailscale_funnel ;;
  cloudflare-quick) setup_cloudflare_quick ;;
  cloudflare-named) setup_cloudflare_named ;;
  *)
    echo "===================================================================="
    echo "  ✅ ติดตั้งเสร็จแล้ว! เปิดใช้งานในวง LAN ได้ที่พอร์ต ${PORT}"
    echo "  ดูลิงก์ทั้งหมดได้ด้วยคำสั่ง: ./scripts/show-url.sh"
    echo "===================================================================="
    ;;
esac
