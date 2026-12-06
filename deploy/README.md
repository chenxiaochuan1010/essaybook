# 作文本部署说明（NAS 双入口）

目标：服务只跑在家里的 NAS 上，提供两个入口，共用同一份数据。

- 家里：iPad / Mac 连家庭 Wi-Fi，直接打开 `http://NAS-IP:3000`，不需要开 Tailscale。
- 外面：设备先连上 Tailscale（App 里 Connect），再打开
  `https://NAS-NAME.<tailnet>.ts.net/`。

两个入口是**同一个容器、同一个 SQLite**，不是两套部署。对外 HTTPS 由 `tailscale serve`
反代到 `http://127.0.0.1:3000`，局域网直连不受影响。

> **安全边界**：应用没有 PIN，边界是家庭 Wi-Fi + tailnet。
> **不要在任何路由器上把 3000 端口转发到公网。** `tailscale serve` 只对 tailnet 内可见；
> 公开到互联网是 `tailscale funnel`，本项目不用。

## 一、两个入口对照

| 场景 | 地址 | 是否需要 Tailscale | 说明 |
| --- | --- | --- | --- |
| 家里 | `http://NAS-IP:3000` | 不需要 | 连家庭 Wi-Fi 直连 NAS；HTTP，主屏幕图标是网页快捷方式 |
| 外面 | `https://NAS-NAME.<tailnet>.ts.net/` | 需要，设备装 Tailscale App 并 Connect | `tailscale serve` 仅 tailnet 内可见；HTTPS，完整 PWA |

- 两个入口读写同一个 `./data/essaybook.sqlite`，作文、版本、修订和稿费记录完全一致。
- 家里入口不依赖 Tailscale：Tailscale 断开时，家里仍然能正常使用。
- Cookie 按 origin 隔离，`http://NAS-IP:3000` 和 `https://NAS-NAME.<tailnet>.ts.net/`
  各自独立登录，切换入口需要重新点一次身份。

## 二、需要准备

- 一台能跑 Docker 的 NAS（群晖、威联通、Unraid 或 Linux 小主机）
- NAS 的局域网 IP 做 DHCP 保留，避免重启后地址变化（本文统一写作 `NAS-IP`）
- NAS 上安装 Tailscale（Synology 套件），保持服务常驻
- 不需要购买域名，不需要 Cloudflare，不需要 VPS

## 三、首次部署（局域网入口）

### 0. 先跑预检

把项目目录拷到 NAS 上，例如 `/volume1/docker/essaybook`，在项目根目录运行：

```bash
sh deploy/preflight.sh
```

确认 Docker / Compose 在、架构是 x86_64、3000 端口空闲、data 目录可写。

> DSM 7.1 的 Docker 包只有 Compose v1（`docker-compose`），没有 `docker compose`。
> 项目里的 compose 文件带 `version: "3.8"`，用 `sudo docker-compose` 即可。

### 1. 配置本机参数

```bash
cd /volume1/docker/essaybook
cp .env.example .env
```

编辑 `.env`：

```dotenv
PUID=1000
PGID=1000
LAN_BIND=0.0.0.0
APP_PORT=3000
COOKIE_SECURE=
TZ=Asia/Shanghai
BACKUP_INTERVAL_HOURS=24
BACKUP_KEEP=30
```

- `PUID` / `PGID`：运行容器的用户。用 `id` 查看；群晖常见 `1026:100`。
- `LAN_BIND`：保持 `0.0.0.0`，监听所有网卡，局域网和 `tailscale serve` 的回环代理
  都能连上。不要改成 `127.0.0.1`。
- `APP_PORT`：保持 `3000`。
- `COOKIE_SECURE`：**留空即可**，服务端会按请求协议自动判断。
  `tailscale serve` 反代会带 `X-Forwarded-Proto: https`，HTTPS 入口的 Cookie 自动带
  `Secure`；局域网 HTTP 入口不带，两个入口都能正常登录。
  只有需要强制时才填 `true` / `false`：填 `true` 会让局域网 HTTP 入口一直提示
  「请先选择身份」，填 `false` 则 HTTPS 入口失去 `Secure` 保护。

### 2. 数据目录权限

```bash
mkdir -p data
sudo chown -R 1000:1000 data
```

容器用 `.env` 里的用户运行，`data/` 必须让这个用户可写，否则 SQLite 会启动失败。

### 3. 构建并启动

```bash
sudo /usr/local/bin/docker-compose up -d --build
sudo /usr/local/bin/docker-compose ps
sudo /usr/local/bin/docker-compose logs --tail=100
```

看到 `Up` 后，先在 NAS 本机验证：

```bash
curl -sS http://127.0.0.1:3000/api/health
# {"ok":true,...}
```

### 4. 从局域网访问

在 NAS 上：

```bash
curl -sS http://NAS-IP:3000/api/health
```

在 Mac / iPad 的 Safari 打开：

```
http://NAS-IP:3000
```

如果打不开：

- DSM 防火墙放行局域网到 TCP 3000
- 确认 NAS 的 IP 没变（做了 DHCP 保留）
- **不要在路由器上把 3000 转发到公网**

## 四、开启 Tailscale 入口（serve）

NAS 上 Tailscale 的二进制在 `/var/packages/Tailscale/target/bin/tailscale`，下面都写全路径。

### 1. 确认已连接

```bash
sudo /var/packages/Tailscale/target/bin/tailscale status
```

能看到本机 `100.x.y.z` 和同一 tailnet 的其他设备，说明已登录并在线。
如果提示未登录，先在 DSM 里打开 Tailscale 套件登录同一 tailnet。

### 2. 开启 serve

```bash
sudo /var/packages/Tailscale/target/bin/tailscale serve --bg http://127.0.0.1:3000
```

`--bg` 表示放到后台常驻。也可以用项目里的幂等脚本：

```bash
sudo bash deploy/tailscale-serve.sh
```

> **报 `Access denied: serve config denied` 时**：`serve` 必须由 root 或 operator 执行。
> 群晖上 `sudo` 的 PAM 偶尔不认密码，更稳的做法是把操作权一次性交给某个管理员账号：
>
> ```bash
> sudo /var/packages/Tailscale/target/bin/tailscale set --operator=你的用户名
> ```
>
> 之后这个账号直接跑 `tailscale serve ...` 即可免 sudo。校验：`tailscale debug prefs | grep OperatorUser`。
> 群晖上建 root 任务的入口是「控制面板 → 任务计划 → 新增 → 用户定义的脚本」，
> 用户选 `root`、计划选「手动」、命令填上面那条，保存后点「运行」。
> 任务是临时的，跑完在「操作 → 删除」里删掉。

### 3. 查看状态

```bash
sudo /var/packages/Tailscale/target/bin/tailscale serve status
```

输出类似：

```
https://NAS-NAME.<tailnet>.ts.net (tailnet only)
|-- / proxy http://127.0.0.1:3000
```

`(tailnet only)` 表示只有登录同一个 tailnet、并且已经 Connect 的设备才能访问；
没装 Tailscale 的浏览器打不开，这是预期行为。要公开到互联网需要 `tailscale funnel`，
本项目不用。

### 4. 管理台设置（一次性）

- DNS → 启用 **MagicDNS**，这样能用 `NAS-NAME.<tailnet>.ts.net` 而不是 IP。
- DNS → 启用 **HTTPS Certificates**，`serve` 才会签发 HTTPS 证书。
- Machines → 找到这台 NAS → **Disable key expiry**，避免 tailnet 密钥过期后入口失效。
- 给 NAS 做 **DHCP 保留**，保证家里入口的 `NAS-IP` 稳定。

### 5. 停掉 serve

```bash
sudo /var/packages/Tailscale/target/bin/tailscale serve reset
```

停掉后不影响局域网 `http://NAS-IP:3000`。

## 五、验收清单

- [ ] 家里：关掉 Tailscale，打开 `http://NAS-IP:3000`，能进身份选择页
- [ ] 外面：手机开蜂窝、关 Wi-Fi，Tailscale 保持连接，打开
      `https://NAS-NAME.<tailnet>.ts.net/`，能进身份选择页
- [ ] 两个入口看到的是同一批作文（家里新建，外面能读到）
- [ ] 家里入口在 Tailscale 断开时仍然可用

iPad 功能验收（家里 / 外面任选一个入口）：

- [ ] 第一次以小朋友身份进入，能填写名字
- [ ] 中文输入法：拼音、候选词、标点、长按选词、撤销都正常
- [ ] 空白正文点一下会自动出现首行缩进，回车后下一段也缩进
- [ ] 键盘弹起时不遮挡正在写的那一行，底部按钮仍可点
- [ ] 切到别的 App 再回来，刚写的内容还在
- [ ] 横屏 / 竖屏 / 分屏切换后布局不破
- [ ] 「添加到主屏幕」后全屏运行，状态栏颜色正常
- [ ] 孩子提交审阅 → 爸爸修订 → 妈妈修订 → 孩子逐条处理
- [ ] 冲突提示能二选一，完成后能生成成品
- [ ] 成品成书展开动画、跳过、打印 / 存 PDF 都正常
- [ ] 稿费申请 → 爸妈确认 → 未结算清零、累计增加、历史记录有结算人
- [ ] 成品纸面在 iPad 上保持浅色纸张效果
- [ ] 删除 → 回收站恢复；爸妈能彻底删除

## 六、iPad 上的使用

1. Safari 打开对应入口
2. 点分享 → 「添加到主屏幕」
3. 从主屏幕进入，第一次以小朋友身份进入会要求填名字

- 可以放两个主屏幕图标：一个指向 `http://NAS-IP:3000`（家里），
  一个指向 `https://NAS-NAME.<tailnet>.ts.net/`（外面）。
- Cookie 按 origin 隔离：在两个入口之间切换，需要重新点一次身份。
- HTTP 下 Service Worker 不会注册，家里图标只是网页快捷方式；
  HTTPS 下才是完整 PWA。应用本来不做离线写作，在线使用不受影响。

## 七、数据与备份

容器里的 `/app/data` 挂载到宿主机的 `./data`，里面主要有：

```
data/
├── essaybook.sqlite        # 主数据库（作文、版本、修订记录）
├── essaybook.sqlite-wal    # SQLite 预写日志
└── backups/                # 数据库快照
    └── essaybook-2026-11-01T01-12-52-433Z-auto.sqlite
```

两个入口读写的是同一个数据库文件，备份一次即可覆盖两边。

- 服务每 24 小时自动做一次一致性快照（`VACUUM INTO`，不需要停服），保留最近 30 份。
- 设置页可以随时「立即备份」，并查看备份列表。
- 每份备份都会做 `PRAGMA integrity_check`，结果显示「已校验」或「校验失败」。
- 设置页还可以「导出全部作文（Markdown）」，单篇作文在版本历史页导出。

### 强烈建议：再留一份异地副本

NAS 本身会坏，误删也可能发生。任选一种：

- 群晖 Hyper Backup 定时把 `/volume1/docker/essaybook/data` 同步到 USB 硬盘或另一台 NAS
- 用 rsync 定时复制到另一台机器：

```bash
rsync -av --delete /volume1/docker/essaybook/data/backups/ user@other-host:/backup/essaybook/
```

### 从备份恢复

```bash
cd /volume1/docker/essaybook
sudo /usr/local/bin/docker-compose stop

# 先保留当前数据库，万一恢复错了还能回去
mv data/essaybook.sqlite data/essaybook.sqlite.broken
rm -f data/essaybook.sqlite-wal data/essaybook.sqlite-shm

cp data/backups/essaybook-xxxx-auto.sqlite data/essaybook.sqlite
sudo chown 1000:1000 data/essaybook.sqlite

sudo /usr/local/bin/docker-compose start
```

校验备份可以在 Mac 上做（项目里有 Node 22+）：

```bash
node scripts/check-backup.mjs "/Volumes/docker/essaybook/data/backups/essaybook-xxxx-auto.sqlite"
```

或者用 NAS 上的 sqlite3：

```bash
sqlite3 data/backups/essaybook-xxxx-auto.sqlite 'PRAGMA integrity_check;'
```

## 八、升级

```bash
cd /volume1/docker/essaybook
# 重新拷贝项目文件（没有 git remote 时）
sudo /usr/local/bin/docker-compose up -d --build
```

数据库结构变更会在启动时自动执行 `CREATE TABLE IF NOT EXISTS`；升级前建议先在设置页点一次「立即备份」。

升级后 `tailscale serve` 配置仍然有效，指向的还是 `127.0.0.1:3000`，不需要重配。

### 从开发机同步代码（群晖没有 git 时）

群晖自带的套件里通常**没有 `git` 命令**（目录里可能有 `.git` 但无法执行），
所以不能在上面 `git pull`，要从开发机把文件推上去：

```bash
# 群晖默认关闭 SFTP 子系统，scp 必须加 -O 走传统协议，否则报
# "subsystem request failed on channel 0"
scp -O -i ~/.ssh/id_ed25519 apps/server/src/lib/auth.ts \
  cxc@NAS-IP:/volume1/docker/essaybook/apps/server/src/lib/auth.ts

scp -O -i ~/.ssh/id_ed25519 docker-compose.yml \
  cxc@NAS-IP:/volume1/docker/essaybook/docker-compose.yml
```

Docker 属于 root，`cxc` 账号不在 docker 组，所以 compose 命令都要 `sudo`；
可以用 `sudo -n true` 判断是否免密，否则需要在终端里手动输密码。

只同步源码时**不要整目录覆盖**（`rsync --delete` 之类），
`.env`、`data/` 和 NAS 上的本地改动会被冲掉；只推改动过的那几个文件更安全。
推完再 `up -d --build`，Docker 层会因内容变化自动重建。

## 九、环境变量

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `PUID` / `PGID` | `1000` / `1000` | 容器运行用户；群晖常见 `1026` / `100`，用 `id` 确认 |
| `LAN_BIND` | `0.0.0.0` | 监听地址；双入口下保持 `0.0.0.0` |
| `APP_PORT` | `3000` | 宿主机端口 |
| `COOKIE_SECURE` | 留空（自动判断） | 留空时按请求协议决定 `Secure`：HTTPS 带、HTTP 不带；填 `true` / `false` 则强制 |
| `TZ` | `Asia/Shanghai` | 时区，影响「今日稿费」的日期边界 |
| `BACKUP_INTERVAL_HOURS` | `24` | 自动备份间隔，设为 `0` 关闭 |
| `BACKUP_KEEP` | `30` | 保留多少份自动备份 |
| `BACKUP_DISABLED` | `false` | 设为 `true` 完全关闭自动备份 |

## 十、故障排查与常见问题

**`https://NAS-NAME.<tailnet>.ts.net/` 打不开**
先确认要访问的设备装了 Tailscale App 并且已 Connect、登录的是同一个 tailnet；
再在 NAS 上检查：

```bash
sudo /var/packages/Tailscale/target/bin/tailscale status
sudo /var/packages/Tailscale/target/bin/tailscale serve status
```

`serve status` 里应该有 `(tailnet only)` 和 `proxy http://127.0.0.1:3000`。
如果没有，重跑 `sudo bash deploy/tailscale-serve.sh`。

Tailscale 一切正常却仍然打不开时，**优先怀疑代理软件劫持**，
见下面的「代理软件劫持」一条——这是实际遇到过的最费解的一种。

**报 `Access denied: serve config denied` / `serve status` 也报权限错误**
`serve` 由 tailscaled 管理，普通账号默认无权改配置。两种解法：
用 root 执行（`sudo ... serve --bg ...`），或者一次性把操作权交给你的账号：

```bash
sudo /var/packages/Tailscale/target/bin/tailscale set --operator=你的用户名
```

`tailscale cert` 报 `Access denied: cert access denied` 是同一原因，设置 operator 后即消失；
不过 `serve` 会自己向 Tailscale 申请证书，不需要手动跑 `tailscale cert`。

**不装 Tailscale 用浏览器测 `ts.net` 打不开，是不是坏了？**
不是。`serve` 只对 tailnet 内可见，客户端必须先装并连上 Tailscale。
公开到互联网的是 `funnel`，本项目没有启用，也不应该启用。

**Tailscale 已连接、NAS 也在线，但浏览器里 `ts.net` / `NAS-IP` 都打不开（代理软件劫持）**

如果 Mac 上开着 Shadowrocket / Clash / Surge 这类代理软件，浏览器流量会先被它接管。
默认规则把「不在中国 IP 段的地址」全部当作境外流量送去代理节点，而代理节点在公网，
**进不了你家的 tailnet 和局域网**，于是请求返回 503，页面停在加载中。

自查（终端里两条命令就能确认）：

```bash
# 1) 看系统代理和它的例外列表
scutil --proxy

# 2) 对比：直连能通、走代理不通，就是被劫持了
curl --noproxy '*' -o /dev/null -w '直连 %{http_code}\n' https://NAS-NAME.<tailnet>.ts.net/
curl -x http://127.0.0.1:1082 -o /dev/null -w '代理 %{http_code}\n' https://NAS-NAME.<tailnet>.ts.net/
```

例外列表里缺 `100.64.0.0/10`（Tailscale 地址段）和 `*.ts.net`，就是这个问题。

修法：在代理软件的配置里加两处直连。以 Shadowrocket 为例，配置文件中：

```ini
[General]
# 追加 Tailscale 地址段与 MagicDNS 域名
skip-proxy = 192.168.0.0/16, 10.0.0.0/8, 172.16.0.0/12, localhost, *.local, captive.apple.com, 100.64.0.0/10, *.ts.net

[Rule]
# 必须放在 FINAL,PROXY 之前
IP-CIDR,100.64.0.0/10,DIRECT,no-resolve
DOMAIN-SUFFIX,ts.net,DIRECT
GEOIP,CN,DIRECT
FINAL,PROXY
```

改完在代理软件里重新选中该配置。验证：`scutil --proxy` 的例外列表里出现 `*.ts.net`
和 `100.64.0.0/10`，浏览器能打开身份选择页。

> **顺带一个 DNS 坑**：`ts.net` 域名只有 Tailscale 的 MagicDNS（`100.100.100.100`）能解析，
> 阿里 / 腾讯等公共 DNS 会返回 NXDOMAIN。所以代理软件的 `dns-server` 不能接管 `ts.net`。
> 上面的 `DOMAIN-SUFFIX,ts.net,DIRECT` 让查询走系统 DNS，问题即消失。
> 注意 `curl -x` 是强制走代理、**不读** `skip-proxy` 例外，用它测直连规则会得到误判；
> 要验证真实浏览器行为，看 `scutil --proxy` 或用浏览器实际打开。

**局域网 `http://NAS-IP:3000` 打不开**
检查 DSM 防火墙是否放行局域网到 TCP 3000、NAS 的 IP 是否变了、
`sudo /usr/local/bin/docker-compose ps` 里容器是否 `Up`。

**打开页面一直停在「正在连接家里的书架」**
检查 NAS 上的容器是否在运行；在 NAS 上 `curl http://127.0.0.1:3000/api/health`
看服务本身是否正常；再检查 Mac/iPad 是否和 NAS 在同一个 Wi-Fi、NAS 的 IP 是否变了。

**能打开页面，但一操作就提示「请先选择身份」**
先看 `.env` 里的 `COOKIE_SECURE`：留空时服务端会自动按协议匹配，一般不会出这个问题。
如果之前手填了 `true`，局域网 HTTP 入口就带不上 Cookie——把它清空（`COOKIE_SECURE=`）
或删掉这一行，再 `docker-compose up -d` 重启容器。

**iPad 上写作时中文输入有问题吗？**
编辑器用的是原生 `textarea`，中文输入法在 iPad Safari 上最稳；没有使用 contenteditable。

**数据目录权限报错**
群晖上常见 1026:100（用 `id` 确认）。如果 `id` 显示 1026:100，就把下面的 1000:1000 换成 1026:100：
`sudo chown -R 1000:1000 data`。

**想换端口**
修改 `.env` 的 `APP_PORT`，例如 `8080`，然后重启容器；访问 `http://NAS-IP:8080`。
同时要改 `tailscale serve` 的目标：

```bash
sudo /var/packages/Tailscale/target/bin/tailscale serve --bg http://127.0.0.1:8080
```

**局域网里其他人能看到吗？**
会。应用没有 PIN，能连到家里 Wi-Fi 的设备都能打开并切换身份。建议：
- 不要把 3000 转发到公网
- 访客网络与家庭网络隔离
- 如果以后需要更强约束，可以给应用加 PIN
