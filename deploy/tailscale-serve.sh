#!/usr/bin/env bash
# 幂等开启 Tailscale serve 入口（仅 tailnet 内可见，不是 funnel）。
# 用法：sudo bash deploy/tailscale-serve.sh
# 作用：把 https://NAS-NAME.<tailnet>.ts.net/ 反代到 http://127.0.0.1:3000。
# 不影响局域网直连 http://NAS-IP:3000。

set -euo pipefail

PORT="${APP_PORT:-}"
if [[ -z "$PORT" ]]; then
  env_file="$(cd "$(dirname "$0")/.." && pwd)/.env"
  if [[ -f "$env_file" ]]; then
    PORT="$(grep -E '^APP_PORT=' "$env_file" | tail -1 | cut -d= -f2- | tr -d '[:space:]' || true)"
  fi
fi
PORT="${PORT:-3000}"
TARGET="http://127.0.0.1:${PORT}"

# 群晖套件优先，其它系统退回 PATH 里的 tailscale。
TS=""
if [[ -x /var/packages/Tailscale/target/bin/tailscale ]]; then
  TS=/var/packages/Tailscale/target/bin/tailscale
elif command -v tailscale >/dev/null 2>&1; then
  TS="$(command -v tailscale)"
else
  echo "未找到 tailscale：既没有 /var/packages/Tailscale/target/bin/tailscale，也不在 PATH 里。" >&2
  echo "请先安装 Synology 版 Tailscale（DSM 7 / x86_64）。" >&2
  exit 1
fi

echo "== 检查 Tailscale 连接 =="
status_json="$("$TS" status --json 2>/dev/null || true)"
if [[ -n "$status_json" ]]; then
  if ! grep -q '"BackendState"[[:space:]]*:[[:space:]]*"Running"' <<<"$status_json"; then
    echo "Tailscale 未连接（BackendState 不是 Running）。" >&2
    echo "先在 DSM 里打开 Tailscale 套件，登录同一 tailnet 并 Connect，再运行本脚本。" >&2
    exit 1
  fi
else
  status_output="$("$TS" status 2>&1)" || {
    echo "tailscale status 执行失败，服务可能未启动：" >&2
    printf '%s\n' "$status_output" >&2
    exit 1
  }

  if grep -qiE 'logged out|not logged in|stopped|needs login' <<<"$status_output"; then
    echo "Tailscale 未登录或已断开。" >&2
    echo "先在 DSM 里打开 Tailscale 套件，登录同一 tailnet 并 Connect，再运行本脚本。" >&2
    printf '%s\n' "$status_output" >&2
    exit 1
  fi
fi

echo "已连接。"

echo "== 检查 serve 配置 =="
serve_output="$("$TS" serve status 2>&1 || true)"

if grep -qiE 'access denied|serve config denied' <<<"$serve_output"; then
  cat >&2 <<EOF
当前账号无权管理 serve 配置（$TS serve status 返回 Access denied）。

两种解法，任选一种：
  1) 用 root 跑本脚本：sudo bash $0
  2) 一次性把操作权交给本账号（需要 root 执行一次）：
     sudo $TS set --operator=$(id -un)
     之后直接 bash $0 即可，免 sudo。

群晖上建 root 任务的入口：控制面板 → 任务计划 → 新增 → 用户定义的脚本，
用户选 root、计划选手动、命令填上面那条 sudo，保存后点「运行」，跑完删掉任务。
EOF
  exit 1
fi

if grep -qiE 'no serve config|not serving' <<<"$serve_output"; then
  serve_output=""
fi

if [[ -n "$serve_output" ]]; then
  if grep -qF "proxy ${TARGET}" <<<"$serve_output"; then
    echo "serve 已指向 $TARGET，跳过。"
  else
    echo "已有其它 serve 配置，本脚本不自动覆盖：" >&2
    printf '%s\n' "$serve_output" >&2
    echo "确认后先执行 serve reset，再重跑本脚本。" >&2
    exit 1
  fi
else
  echo "尚未启用 serve，写入后台配置：$TARGET"
  "$TS" serve --bg "$TARGET"
fi

echo "== serve status =="
"$TS" serve status 2>&1 || true

cat <<'EOF'

完成。访问地址形如：
  https://NAS-NAME.<tailnet>.ts.net/

前提：
  - 管理台已启用 MagicDNS 与 HTTPS Certificates
  - 该机器已 Disable key expiry
  - 访问设备装了 Tailscale App 并 Connect（serve 只对 tailnet 内可见）

局域网入口不变：http://NAS-IP:3000
停掉 serve：sudo <tailscale 路径> serve reset
EOF
