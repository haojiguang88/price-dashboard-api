#!/bin/bash
# 千岛每日采集：读 spu_list.txt，每品抓 收购/在售/汇总，存 data/日期/ 下
# 365天线只拉 spu_curve.txt 里还没铺过历史的新品；已有历史的不请求。
# 用法: ./qd_daily.sh            （按清单全量跑）
# 环境: QD_HOME 数据目录（默认脚本所在目录），QD_CLIENT 二进制路径
#       QD_FORCE_CURVE=1 时对清单全部重拉365天线
# 清单格式: 每行一个 spuId，# 开头是注释，可在 id 后空格加备注名
# 频率: 每请求间隔 4 秒。遇到 405 停 30 分钟再打一次，仍无数据则停止。
set -u
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
HOME_DIR="${QD_HOME:-$SCRIPT_DIR}"
# 按平台自动选二进制（Mac 调试用 mac 版，服务器用 linux 版）
if [ -n "${QD_CLIENT:-}" ]; then
  CLIENT="$QD_CLIENT"
else
  case "$(uname -s)-$(uname -m)" in
    Darwin-arm64)  CLIENT="$HOME_DIR/qdclient_mac";;
    Linux-x86_64)  CLIENT="$HOME_DIR/qdclient_linux_amd64";;
    Linux-aarch64) CLIENT="$HOME_DIR/qdclient_linux_arm64";;
    *) echo "未支持的平台: $(uname -s)-$(uname -m)"; exit 1;;
  esac
fi
# python3 用系统 PATH 里的（服务器一般是 /usr/bin/python3）
PY=$(command -v python3) || { echo "服务器没装 python3，先装: apt install python3"; exit 1; }
LIST="$HOME_DIR/spu_list.txt"
CURVE_LIST="$HOME_DIR/spu_curve.txt"
FORCE_CURVE="${QD_FORCE_CURVE:-0}"
TOKEN="Bearer garbage.invalid.token"
DAY=$(date +%F)
OUT="$HOME_DIR/data/$DAY"
mkdir -p "$OUT"
LOG="$OUT/_run.log"
QD_BACKOFF_SEC="${QD_BACKOFF_SEC:-1800}"
WAITED_405=0

[ -x "$CLIENT" ] || { echo "缺可执行客户端 $CLIENT"; exit 1; }
[ -f "$LIST" ] || { echo "缺清单文件 $LIST（每行一个 spuId）"; exit 1; }

log_msg() {
  echo "[$(date +%T)] $*" >> "$LOG"
  echo "[$(date +%T)] $*" >&2
}

curve_needed() {
  local spu="$1"
  if [ "$FORCE_CURVE" = "1" ]; then
    return 0
  fi
  [ -f "$CURVE_LIST" ] || return 1
  grep -E -q "^${spu}([[:space:]]|$)" "$CURVE_LIST"
}

decode_raw() { # rawfile outfile -> prints OK | RATE_LIMITED | EMPTY
  "$PY" - "$1" "$2" <<'PY'
import json, sys, zlib

raw_path, out_path = sys.argv[1], sys.argv[2]
raw = open(raw_path, "rb").read()
gzip_at = raw.find(b"\x1f\x8b")
if gzip_at >= 0:
    text = zlib.decompressobj(47).decompress(raw[gzip_at:]).decode("utf-8", "replace")
else:
    brace = raw.find(b"{")
    text = raw[brace:].decode("utf-8", "replace") if brace >= 0 else ""
open(out_path, "w", encoding="utf-8").write(text)

head = raw[:800].decode("utf-8", "replace")
code = None
message = ""
payload = None
stripped = text.strip()
if stripped.startswith("{"):
    try:
        payload = json.loads(stripped)
    except json.JSONDecodeError:
        payload = None
if isinstance(payload, dict):
    code = payload.get("code")
    message = str(payload.get("message") or "")

if (
    "405 Not Allowed" in head
    or str(code) == "405"
    or "手速" in message
    or "太快了" in message
):
    print("RATE_LIMITED")
elif not stripped or payload is None:
    print("EMPTY")
else:
    print("OK")
PY
}

fetch_once() { # path body outfile -> status
  sleep 4
  RAW=$(mktemp "${TMPDIR:-/tmp}/qd_daily_raw.XXXXXX")
  QD_PATH="$1" QD_BODY="$2" "$CLIENT" "$TOKEN" > "$RAW" 2>&1
  decode_raw "$RAW" "$3"
  rm -f "$RAW"
}

fetch() { # path body outfile
  local status
  status="$(fetch_once "$1" "$2" "$3" | tail -n 1)"
  if [ "$status" = "RATE_LIMITED" ]; then
    if [ "$WAITED_405" -ne 0 ]; then
      log_msg "收购接口再次 405，停止后续请求"
      exit 75
    fi
    WAITED_405=1
    log_msg "收购接口 405，停止请求，${QD_BACKOFF_SEC} 秒后再试一次"
    sleep "$QD_BACKOFF_SEC"
    status="$(fetch_once "$1" "$2" "$3" | tail -n 1)"
    if [ "$status" != "OK" ]; then
      log_msg "30 分钟后仍无数据（$status），停止后续请求"
      exit 75
    fi
    log_msg "30 分钟后已有数据，继续采集"
  fi
}

while read -r line; do
  case "$line" in ''|\#*) continue;; esac
  SPU=$(echo "$line" | awk '{print $1}')
  NAME=$(echo "$line" | cut -d' ' -f2-)
  D="$OUT/$SPU"; mkdir -p "$D"
  log_msg "$SPU $NAME"
  fetch /c2c-web/v1/stock-order/spu/selling-info "{\"spuId\":\"$SPU\"}" "$D/selling.json"
  PRODUCT_ID=$("$PY" - "$D/selling.json" "$SPU" <<'PY'
import json, sys
spu = sys.argv[2]
try:
    data = (json.load(open(sys.argv[1])).get("data") or {})
except Exception:
    print(spu); raise SystemExit
items = data.get("hostItems") or []
product = ""
if items:
    host = items[0] or {}
    product = str(host.get("anchoredProductId") or "")
    common = host.get("commonProduct") or {}
    product = product or str(common.get("id") or "")
print(product or spu)
PY
)
  fetch /c2c-web/v1/stock-order/sp-stock-order-summery "{\"productId\":\"$PRODUCT_ID\",\"direction\":\"BUY\",\"offset\":\"0\",\"limit\":\"20\"}"  "$D/buy.json"
  fetch /c2c-web/v1/stock-order/sp-stock-order-summery "{\"productId\":\"$PRODUCT_ID\",\"direction\":\"SELL\",\"offset\":\"0\",\"limit\":\"20\"}" "$D/sell.json"
  fetch /c2c-web/v1/common/get-spu-trading-summary-by-time "{\"spuId\":\"$SPU\",\"timeBucketWidth\":\"30 days\"}" "$D/summary30.json"
  if curve_needed "$SPU"; then
    log_msg "$SPU 未铺历史，拉365天线"
    fetch /c2c-web/v1/common/get-price-line "{\"spId\":\"$SPU\",\"bucketLength\":\"365 days\",\"filters\":[]}" "$D/curve365.json"
    # 有的品只认 spuId 不认 spId（两种 id 空间），空结果自动换 key 重试
    if grep -q '"prices":\[\]' "$D/curve365.json" 2>/dev/null; then
      fetch /c2c-web/v1/common/get-price-line "{\"spuId\":\"$SPU\",\"bucketLength\":\"365 days\",\"filters\":[]}" "$D/curve365.json"
    fi
  else
    log_msg "$SPU 跳过365天线（历史已铺）"
  fi
done < "$LIST"

# 汇总成一张 CSV 表（Excel 直接打开）
"$PY" - "$OUT" <<'EOF'
import json, os, sys, csv
out = sys.argv[1]
rows = []
for spu in sorted(os.listdir(out)):
    d = os.path.join(out, spu)
    if not os.path.isdir(d): continue
    def load(f):
        try: return json.load(open(os.path.join(d,f)))
        except Exception: return {}
    buy, sell, summ, curve = load('buy.json'), load('sell.json'), load('summary30.json'), load('curve365.json')
    bd, sd = buy.get('data') or {}, sell.get('data') or {}
    bs, ss = bd.get('summery') or {}, sd.get('summery') or {}
    s30 = summ.get('data') or {}
    ps = (curve.get('data') or {}).get('prices') or []
    rows.append({
        'spuId': spu,
        '最新成交价': ps[-1]['price'] if ps else '',
        '30天均价': s30.get('avgTradingPrice',''),
        '30天成交量': s30.get('tradingVolume',''),
        '收购单数': bd.get('totalCount',''),
        '收购件数': bs.get('totalAmount',''),
        '收购顶价': bs.get('price',''),
        '在售单数': sd.get('totalCount',''),
        '在售件数': ss.get('totalAmount',''),
        '在售底价': ss.get('price',''),
    })
with open(os.path.join(out,'_汇总.csv'),'w',newline='',encoding='utf-8-sig') as f:
    w = csv.DictWriter(f, fieldnames=list(rows[0].keys()) if rows else ['spuId'])
    w.writeheader(); w.writerows(rows)
print(f'完成：{len(rows)} 个品 → {out}/_汇总.csv')
EOF
