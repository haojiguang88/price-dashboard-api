#!/bin/bash
# 千岛每日采集：读 spu_list.txt，每品抓 收购/在售/汇总/一年曲线，存 data/日期/ 下
# 用法: ./qd_daily.sh            （按清单全量跑）
# 环境: QD_HOME 数据目录（默认脚本所在目录），QD_CLIENT 二进制路径
# 清单格式: 每行一个 spuId，# 开头是注释，可在 id 后空格加备注名
# 频率: 每请求间隔 4 秒，每品约 25 秒，50 品约 20 分钟，日一次远低于风控线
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
TOKEN="Bearer garbage.invalid.token"
DAY=$(date +%F)
OUT="$HOME_DIR/data/$DAY"
mkdir -p "$OUT"
LOG="$OUT/_run.log"

[ -x "$CLIENT" ] || { echo "缺可执行客户端 $CLIENT"; exit 1; }
[ -f "$LIST" ] || { echo "缺清单文件 $LIST（每行一个 spuId）"; exit 1; }

fetch() { # path body outfile
  sleep 4
  RAW=$(mktemp "${TMPDIR:-/tmp}/qd_daily_raw.XXXXXX")
  QD_PATH="$1" QD_BODY="$2" "$CLIENT" "$TOKEN" > "$RAW" 2>&1
  "$PY" - "$RAW" "$3" <<'PY'
import zlib, sys
raw_path, out_path = sys.argv[1], sys.argv[2]
raw = open(raw_path, "rb").read()
i = raw.find(b"\x1f\x8b")
text = zlib.decompressobj(47).decompress(raw[i:]).decode("utf-8", "replace") if i >= 0 else raw[raw.find(b'{"'):].decode("utf-8", "replace")
open(out_path, "w").write(text)
PY
  rm -f "$RAW"
}

while read -r line; do
  case "$line" in ''|\#*) continue;; esac
  SPU=$(echo "$line" | awk '{print $1}')
  NAME=$(echo "$line" | cut -d' ' -f2-)
  D="$OUT/$SPU"; mkdir -p "$D"
  echo "[$(date +%T)] $SPU $NAME" >> "$LOG"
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
  fetch /c2c-web/v1/common/get-price-line "{\"spId\":\"$SPU\",\"bucketLength\":\"365 days\",\"filters\":[]}" "$D/curve365.json"
  # 有的品只认 spuId 不认 spId（两种 id 空间），空结果自动换 key 重试
  if grep -q '"prices":\[\]' "$D/curve365.json"; then
    fetch /c2c-web/v1/common/get-price-line "{\"spuId\":\"$SPU\",\"bucketLength\":\"365 days\",\"filters\":[]}" "$D/curve365.json"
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
