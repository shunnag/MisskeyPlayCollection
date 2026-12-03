#!/bin/sh
set -eu
cd "$(dirname "$0")"
if [ "$(id -u)" != 0 ]; then
  echo 'sudo sh install.sh [サブアカウントのトークンファイル]' >&2
  exit 1
fi
token_source=${1:-/etc/kyou-no-tikubi-feed/credentials/misskey-token}
test -s "$token_source" || { echo "トークンファイルが読めません: $token_source" >&2; exit 1; }
install -d -m 0700 /etc/nyapond-tide
if [ "$token_source" != /etc/nyapond-tide/misskey-token ]; then
  install -m 0600 "$token_source" /etc/nyapond-tide/misskey-token
fi
install -d -m 0755 /opt/nyapond-tide
install -m 0644 tide.py /opt/nyapond-tide/tide.py
install -m 0644 nyapond-tide.service nyapond-tide.timer /etc/systemd/system/
systemctl daemon-reload
systemctl start nyapond-tide.service || { journalctl -u nyapond-tide.service -n 12 --no-pager; exit 1; }
systemctl enable --now nyapond-tide.timer
systemctl list-timers nyapond-tide.timer --no-pager
journalctl -u nyapond-tide.service -n 6 --no-pager
