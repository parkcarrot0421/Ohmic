#!/bin/bash
# 라즈베리파이에서 실행: 필요한 것을 깔고, 파이를 켜면 Ohmic 카메라가 저절로 켜지게 함
set -e
DIR="$(cd "$(dirname "$0")" && pwd)"
[ -f "$DIR/ohmic_cam.py" ] || { echo "같은 폴더에 ohmic_cam.py 가 있어야 해요."; exit 1; }

sudo apt-get update
sudo apt-get install -y python3-flask python3-picamera2 avahi-daemon

sudo tee /etc/systemd/system/ohmic-cam.service > /dev/null <<EOF
[Unit]
Description=Ohmic camera
After=network-online.target
Wants=network-online.target

[Service]
User=$(id -un)
ExecStart=/usr/bin/python3 "$DIR/ohmic_cam.py"
Environment=PYTHONUNBUFFERED=1
Restart=on-failure
RestartSec=5

[Install]
WantedBy=multi-user.target
EOF

pkill -f 'python3 .*ohmic_cam\.py' 2> /dev/null || true   # 손으로 켜 둔 예전 서버는 끔
sudo systemctl daemon-reload
sudo systemctl enable ohmic-cam
sudo systemctl restart ohmic-cam

if [ "$(hostname)" != ohmic ]; then
  read -r -p "파이 이름을 ohmic 으로 바꿀까요? 다시 켜면 ohmic.local 로 찾을 수 있어요. (y/N) " A
  if [ "$A" = y ] || [ "$A" = Y ]; then sudo raspi-config nonint do_hostname ohmic; echo "다시 켜 주세요: sudo reboot"; fi
fi
sleep 3
journalctl -u ohmic-cam -n 12 --no-pager -o cat
