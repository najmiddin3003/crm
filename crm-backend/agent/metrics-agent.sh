#!/bin/sh
# CRM monitoring agenti: CPU / RAM / Disk yuklamasini backend'ga yuboradi.
# Har daqiqada cron bilan ishga tushiriladi:
#   * * * * * CRM_API_URL=https://panel.markaz.uz/api CRM_AGENT_KEY=crm_agent_... /opt/crm/metrics-agent.sh
# Kerak: sh, awk, df, curl (Linux, /proc). Kalit: backend'da `npm run agent:key -- <server nomi>`.
set -eu

: "${CRM_API_URL:?CRM_API_URL berilmagan}"
: "${CRM_AGENT_KEY:?CRM_AGENT_KEY berilmagan}"

# CPU: /proc/stat dan 1 soniya oralig'idagi band vaqt ulushi.
cpu_sample() { awk '/^cpu / { idle = $5 + $6; total = 0; for (i = 2; i <= NF; i++) total += $i; print idle, total }' /proc/stat; }
set -- $(cpu_sample); idle1=$1; total1=$2
sleep 1
set -- $(cpu_sample); idle2=$1; total2=$2
cpu=$(awk -v i="$((idle2 - idle1))" -v t="$((total2 - total1))" 'BEGIN { printf "%.1f", (t > 0 ? (1 - i / t) * 100 : 0) }')

# RAM: band = jami - mavjud (MemAvailable; eski yadrolarda — MemFree + Buffers + Cached).
ram=$(awk '/^MemTotal:/ { t = $2 } /^MemAvailable:/ { a = $2 } /^(MemFree|Buffers|Cached):/ { f += $2 }
  END { if (a == "") a = f; printf "%.1f", (t > 0 ? (t - a) / t * 100 : 0) }' /proc/meminfo)

# Disk: asosiy bo'lim (/). "Capacity" — oxiridan ikkinchi ustun (qurilma nomida bo'sh joy bo'lishi mumkin).
disk=$(df -P / | awk 'NR == 2 { v = $(NF - 1); gsub("%", "", v); printf "%.1f", v }')

uptime=$(awk '{ printf "%d", $1 }' /proc/uptime)

curl -fsS -m 10 -X POST "$CRM_API_URL/agent/metrics" \
  -H "Authorization: Bearer $CRM_AGENT_KEY" \
  -H "Content-Type: application/json" \
  -d "{\"cpu\":$cpu,\"ram\":$ram,\"disk\":$disk,\"uptimeSeconds\":$uptime}" >/dev/null
