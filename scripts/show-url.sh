#!/usr/bin/env bash
# ==============================================================================
# Show running status + LAN & Public Free HTTPS URLs on Raspberry Pi
# Usage: ./scripts/show-url.sh
# ==============================================================================

set -euo pipefail

PORT="${PORT:-8080}"
LAN_IP="$(hostname -I 2>/dev/null | awk '{print $1}' || true)"

echo "===================================================================="
echo "  📡 สถานะเซิร์ฟเวอร์ 43T Kiosk Portal"
echo "===================================================================="

if systemctl is-active --quiet kiosk-portal 2>/dev/null; then
  echo "  Service : ✅ kiosk-portal กำลังทำงาน"
else
  echo "  Service : ❌ kiosk-portal ไม่ได้รัน (สั่งเปิด: sudo systemctl start kiosk-portal)"
fi

if [[ -n "${LAN_IP}" ]]; then
  echo "  LAN URL : http://${LAN_IP}:${PORT}/"
fi

if command -v tailscale >/dev/null 2>&1; then
  TS_DNS="$(tailscale status --json 2>/dev/null | node -e "try{const d=JSON.parse(require('fs').readFileSync(0,'utf8'));console.log((d.Self&&d.Self.DNSName||'').replace(/\.$/,''));}catch(e){}" 2>/dev/null || true)"
  if [[ -n "${TS_DNS}" ]]; then
    echo ""
    echo "  🌐 Tailscale Funnel (โดเมนฟรีถาวร เปิดจากเน็ตอื่นได้):"
    echo "     หน้าเมนูรวม    : https://${TS_DNS}/"
    echo "     เปิดกล่อง      : https://${TS_DNS}/christmas/"
    echo "     ScanQR จอยักษ์ : https://${TS_DNS}/scanqr/"
    echo "     ส่งรูปมือถือ   : https://${TS_DNS}/scanqr/send.html"
    echo "     แอดมิน        : https://${TS_DNS}/scanqr/admin.html"
    echo "     โคมลอย        : https://${TS_DNS}/lanterns/"
    echo "     ประวัติบริษัท  : https://${TS_DNS}/heritage/"
    echo "     วัดอรุณ       : https://${TS_DNS}/temple/"
  fi
fi

if systemctl is-active --quiet kiosk-quick-tunnel 2>/dev/null; then
  CF_URL="$(sudo journalctl -u kiosk-quick-tunnel -n 50 --no-pager 2>/dev/null | grep -oE 'https://[a-z0-9-]+\.trycloudflare\.com' | tail -n 1 || true)"
  if [[ -n "${CF_URL}" ]]; then
    echo ""
    echo "  ☁️  Cloudflare Quick Tunnel:"
    echo "     ลิงก์สาธารณะ   : ${CF_URL}/"
    echo "     ScanQR จอยักษ์ : ${CF_URL}/scanqr/"
  fi
fi

echo "===================================================================="
