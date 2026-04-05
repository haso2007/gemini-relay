# Gemini Relay 迁移 / 备份文档

这份文档说明如何把当前已经可用的 **Gemini relay / chat-with-gemini** 能力迁移到别的 Ubuntu 或其它带浏览器的 Linux 主机上，并说明要备份哪些文件。

适用目标：
- Ubuntu / Debian / 其它 Linux
- 有桌面浏览器环境，或至少能启动 Chrome / Chromium / Google Chrome
- 希望复用当前这套：
  - `chat-with-gemini` 透明聊天入口
  - `gemini-relayd` 本地中继守护进程
  - `gemini-skill` 浏览器自动化能力

---

# 1. 当前这套功能由哪几部分组成

当前 Gemini relay 不是单一文件，而是三层结构：

## A. 透明聊天 skill 入口
目录：
- `/root/.openclaw/workspace/skills/chat-with-gemini/`

作用：
- 触发词：`chat with gemini` / `使用gemini聊天` 等
- 通过本地 `relay_client.py` 与 `gemini-relayd` 通信
- 把用户消息转发给 Gemini，并把 Gemini 回复回传到当前聊天

关键文件：
- `skills/chat-with-gemini/SKILL.md`
- `skills/chat-with-gemini/scripts/relay_client.py`

## B. 本地 relay 守护进程
目录：
- `/root/.openclaw/workspace/services/gemini-relayd/`

作用：
- 提供本地 HTTP 服务
- 管理当前 chat session
- 调用 `gemini-skill` 完成真正的 Gemini 网页操作

关键文件：
- `services/gemini-relayd/server.js`
- `services/gemini-relayd/gemini-adapter.js`
- `services/gemini-relayd/session-manager.js`
- `services/gemini-relayd/control.sh`
- `services/gemini-relayd/package.json`

运行时状态文件：
- `services/gemini-relayd/state/server.pid`
- `services/gemini-relayd/state/sessions.json`
- `services/gemini-relayd/logs/server.log`

## C. Gemini 浏览器自动化 skill
目录：
- `/root/.openclaw/workspace/skills/gemini-skill/`

作用：
- 实际控制 Gemini 网页
- 切换模型到 Pro
- 识别输入框、发送按钮、stop 状态
- 支持问答与生图

关键文件/目录：
- `skills/gemini-skill/src/`
- `skills/gemini-skill/package.json`
- `skills/gemini-skill/.env`

输出目录：
- `skills/gemini-skill/gemini-image/`

---

# 2. 最小可用迁移清单

如果你要迁移到另一台 Ubuntu，**最少需要带走这三块**：

## 必带目录
```bash
/root/.openclaw/workspace/skills/chat-with-gemini/
/root/.openclaw/workspace/services/gemini-relayd/
/root/.openclaw/workspace/skills/gemini-skill/
```

## 可选带走
如果你想保留历史图片输出：
```bash
/root/.openclaw/workspace/skills/gemini-skill/gemini-image/
```

如果你想保留 relay 的当前 session 状态（一般不建议强依赖）：
```bash
/root/.openclaw/workspace/services/gemini-relayd/state/sessions.json
```

## 不建议当核心迁移资产依赖的文件
这些文件可以不备份，或在新机器重建：
- `services/gemini-relayd/state/server.pid`
- `services/gemini-relayd/logs/server.log`
- `skills/gemini-skill/gemini-image/*.png`（除非你想保留历史图片）

---

# 3. 推荐的备份方式

建议在原机器上打一个 tar 包。

## 方案 A：只备份 Gemini relay 相关能力
```bash
tar -czf gemini-relay-backup.tar.gz \
  /root/.openclaw/workspace/skills/chat-with-gemini \
  /root/.openclaw/workspace/services/gemini-relayd \
  /root/.openclaw/workspace/skills/gemini-skill
```

## 方案 B：排除运行时垃圾与 node_modules，做更干净的源码备份
这个更适合迁移到新机器后重新安装依赖。

```bash
tar -czf gemini-relay-source-backup.tar.gz \
  --exclude='/root/.openclaw/workspace/skills/gemini-skill/node_modules' \
  --exclude='/root/.openclaw/workspace/services/gemini-relayd/logs' \
  --exclude='/root/.openclaw/workspace/services/gemini-relayd/state/server.pid' \
  --exclude='/root/.openclaw/workspace/skills/gemini-skill/gemini-image' \
  /root/.openclaw/workspace/skills/chat-with-gemini \
  /root/.openclaw/workspace/services/gemini-relayd \
  /root/.openclaw/workspace/skills/gemini-skill
```

**推荐：优先用方案 B。**
因为：
- `node_modules` 可在新机器重装
- 日志/临时 PID 没必要迁移
- 图片产物通常也不影响功能恢复

---

# 4. 新机器需要的系统依赖

## 必要环境
- Node.js（建议 20+，当前环境是 Node 24）
- Python 3（`relay_client.py` 需要）
- Chrome / Google Chrome / Chromium
- 能访问 Gemini 的网络环境

## Ubuntu 推荐安装命令
```bash
sudo apt update
sudo apt install -y python3 python3-pip curl git unzip
```

## Node.js
如果新机器还没有 Node：
```bash
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs
```

检查：
```bash
node -v
npm -v
python3 --version
```

## 浏览器
推荐直接装 Google Chrome。

如果还没装：
```bash
wget -O /tmp/google-chrome.deb https://dl.google.com/linux/direct/google-chrome-stable_current_amd64.deb
sudo apt install -y /tmp/google-chrome.deb
```

检查路径：
```bash
which google-chrome
which google-chrome-stable
which chromium-browser
which chromium
```

---

# 5. 把备份恢复到新机器

假设你已经把压缩包传到新机器：

```bash
mkdir -p /root/.openclaw/workspace
cd /
tar -xzf /path/to/gemini-relay-source-backup.tar.gz
```

如果目录不存在，也可以手动创建目标结构后复制进去。

---

# 6. 新机器最关键的配置文件

## 6.1 Gemini skill 配置
文件：
- `/root/.openclaw/workspace/skills/gemini-skill/.env`

当前内容类似：
```env
BROWSER_PATH=/usr/bin/google-chrome
BROWSER_DEBUG_PORT=40821
BROWSER_PROXY_SERVER=http://127.0.0.1:5890
BROWSER_HEADLESS=false
OUTPUT_DIR=/root/.openclaw/workspace/skills/gemini-skill/gemini-image
DAEMON_PORT=40225
DAEMON_TTL_MS=1800000
```

### 迁移时必须检查这几个字段

#### `BROWSER_PATH`
必须改成新机器实际浏览器路径。
例如：
- `/usr/bin/google-chrome`
- `/usr/bin/google-chrome-stable`
- `/usr/bin/chromium`
- `/usr/bin/chromium-browser`

#### `BROWSER_PROXY_SERVER`
如果新机器访问 Gemini 需要代理，就改成新机器自己的代理地址。
例如：
```env
BROWSER_PROXY_SERVER=http://127.0.0.1:5890
```
如果不需要代理，可以留空或删除这一项（取决于你后续配置逻辑）。

#### `BROWSER_HEADLESS`
推荐：
- 有桌面环境并需要人工观察调试：`false`
- 无头运行：`true`

#### `OUTPUT_DIR`
确认目录存在并可写。

#### `DAEMON_PORT`
这是 `gemini-skill` 内部浏览器守护进程端口。
默认：`40225`

如果新机器端口冲突，可以改。

---

## 6.2 gemini-relayd 本地服务端口
文件：
- `/root/.openclaw/workspace/services/gemini-relayd/control.sh`
- `/root/.openclaw/workspace/skills/chat-with-gemini/scripts/relay_client.py`
- `/root/.openclaw/workspace/services/gemini-relayd/server.js`

当前 relay 服务固定使用：
- `127.0.0.1:40321`

如果你要改端口，至少要同步改这几处：
- `relay_client.py` 里的 `BASE = 'http://127.0.0.1:40321'`
- `control.sh` 里的 `PORT="40321"`
- `server.js` 里的 `PORT = 40321`

**如果没端口冲突，建议保持 40321 不动。**

---

# 7. 安装 Node 依赖

## 7.1 安装 gemini-skill 依赖
```bash
cd /root/.openclaw/workspace/skills/gemini-skill
npm install
```

这会安装：
- `puppeteer-core`
- `puppeteer-extra`
- `puppeteer-extra-plugin-stealth`
- `sharp`
- `@modelcontextprotocol/sdk`

## 7.2 安装 gemini-relayd 依赖
目前 `gemini-relayd` 很轻，主要是本地 JS 文件，通常不需要额外 npm install。
但你仍可以执行：
```bash
cd /root/.openclaw/workspace/services/gemini-relayd
npm install
```

如果它没有 dependencies，也没关系。

---

# 8. 首次运行前的重要现实问题：Gemini 登录态

这套能力本质上是**自动化操作 Gemini 网页**，所以新机器上最现实的前提是：

## 你必须在新机器浏览器里有可用的 Google / Gemini 登录态

否则即使脚本都在，也会卡在：
- 登录页
- 权限页
- 未登录状态

## 推荐做法
在新机器上先手动启动一次浏览器并登录：
1. 打开 Chrome
2. 访问 `https://gemini.google.com`
3. 手动登录你的 Google 账号
4. 确认能正常进入 Gemini 对话页面

然后再跑 relay / skill。

---

# 9. 自测步骤（非常重要）

建议按下面顺序验证。

## 9.1 验证 Gemini skill 浏览器守护进程能启动
```bash
cd /root/.openclaw/workspace/skills/gemini-skill
node src/daemon/server.js
```

预期会看到类似：
- Browser Daemon 已启动
- 端口
- 代理
- CDP 端口

如果这里只是测试，跑通后可 Ctrl+C 退出。

## 9.2 验证 relay 守护进程
```bash
bash /root/.openclaw/workspace/services/gemini-relayd/control.sh start
bash /root/.openclaw/workspace/services/gemini-relayd/control.sh status
```

预期：
```bash
running pid=... url=http://127.0.0.1:40321
```

## 9.3 验证 Python 客户端健康检查
```bash
python3 /root/.openclaw/workspace/skills/chat-with-gemini/scripts/relay_client.py health
```

预期返回：
```json
{"ok": true, "service": "gemini-relayd"}
```

## 9.4 启动一个测试会话
```bash
python3 /root/.openclaw/workspace/skills/chat-with-gemini/scripts/relay_client.py start test-session
```

## 9.5 发送一条测试消息
```bash
python3 /root/.openclaw/workspace/skills/chat-with-gemini/scripts/relay_client.py send test-session '请只回复两个字：收到'
```

如果返回正常，就说明核心链路已经通了。

---

# 10. 当前你最该备份的文件清单

如果你现在就想做一个“最有价值的备份”，建议重点备份这些：

## 核心代码
```text
/root/.openclaw/workspace/skills/chat-with-gemini/SKILL.md
/root/.openclaw/workspace/skills/chat-with-gemini/scripts/relay_client.py

/root/.openclaw/workspace/services/gemini-relayd/server.js
/root/.openclaw/workspace/services/gemini-relayd/gemini-adapter.js
/root/.openclaw/workspace/services/gemini-relayd/session-manager.js
/root/.openclaw/workspace/services/gemini-relayd/control.sh
/root/.openclaw/workspace/services/gemini-relayd/package.json

/root/.openclaw/workspace/skills/gemini-skill/.env
/root/.openclaw/workspace/skills/gemini-skill/package.json
/root/.openclaw/workspace/skills/gemini-skill/src/
```

## 可选保留状态
```text
/root/.openclaw/workspace/services/gemini-relayd/state/sessions.json
```

## 可选保留图片产物
```text
/root/.openclaw/workspace/skills/gemini-skill/gemini-image/
```

---

# 11. 当前这套功能对新机器最容易踩的坑

## 坑 1：浏览器路径不一致
表现：浏览器起不来。

解决：
- 改 `.env` 的 `BROWSER_PATH`
- 用 `which google-chrome` / `which chromium` 确认真实路径

## 坑 2：新机器没有 Gemini 登录态
表现：脚本运行了，但进入登录页或空白页。

解决：
- 先手动登录 `gemini.google.com`

## 坑 3：代理不通
表现：Gemini 页面打不开、加载很慢、外部搜索服务失败。

解决：
- 检查 `.env` 里的 `BROWSER_PROXY_SERVER`
- 如果新机器代理端口不同，必须同步改

## 坑 4：端口冲突
涉及端口：
- `40225`（gemini-skill browser daemon）
- `40321`（gemini-relayd）
- `40821`（Chrome debug port）

解决：
- 改 `.env`
- 改 `relay_client.py`
- 改 `control.sh`
- 改 `server.js`

## 坑 5：把运行时垃圾也一起迁过去
表现：PID 残留、日志混乱、旧 session 干扰。

解决：
- 不要把 `server.pid` 当成必须资产
- 不要迷信 `logs/server.log`
- 尽量迁源码 + 配置，而不是迁旧运行态

---

# 12. 建议的备份策略

我建议你分成两份：

## 备份 A：源码级备份（最重要）
包含：
- chat-with-gemini
- gemini-relayd
- gemini-skill
- `.env`
- `src/`
- `SKILL.md`
- `scripts/`

用途：
- 新机器恢复功能
- 以后升级、修 bug、再分发

## 备份 B：运行态快照（可选）
包含：
- `sessions.json`
- `gemini-image/`
- `server.log`

用途：
- 回看历史
- 保留图片产物
- 调试

但功能恢复最重要的仍是 **备份 A**。

---

# 13. 如果你要做成“可复制到别的 Ubuntu 的发行包”

最实用的方式不是直接整机复制，而是做下面这类目录包：

```text
gemini-relay-bundle/
├── chat-with-gemini/
├── gemini-relayd/
├── gemini-skill/
└── INSTALL.md
```

其中：
- `INSTALL.md` 就写这份文档的精简版
- 新机器按文档装 Node / Python / Chrome
- 解包后改 `.env`
- `npm install`
- 手动登录 Gemini
- 自测 `relay_client.py send`

---

# 14. 你现在可以直接执行的备份命令

如果你要我给一个“现在立刻能用”的命令，我建议这个：

```bash
tar -czf /root/gemini-relay-source-backup-$(date +%F-%H%M%S).tar.gz \
  --exclude='/root/.openclaw/workspace/skills/gemini-skill/node_modules' \
  --exclude='/root/.openclaw/workspace/services/gemini-relayd/logs' \
  --exclude='/root/.openclaw/workspace/services/gemini-relayd/state/server.pid' \
  --exclude='/root/.openclaw/workspace/skills/gemini-skill/gemini-image' \
  /root/.openclaw/workspace/skills/chat-with-gemini \
  /root/.openclaw/workspace/services/gemini-relayd \
  /root/.openclaw/workspace/skills/gemini-skill \
  /root/.openclaw/workspace/docs/gemini-relay-migration-guide.md
```

这样你会得到一份相对干净、适合迁移的备份包。

---

# 15. 一句话结论

如果你想在别的 Ubuntu / 其它带浏览器环境里继续用这套 Gemini relay：

**最重要的是备份这三块：**
- `skills/chat-with-gemini/`
- `services/gemini-relayd/`
- `skills/gemini-skill/`

然后在新机器：
1. 安装 Node / Python / Chrome
2. 恢复目录
3. 改 `gemini-skill/.env`
4. `npm install`
5. 手动登录 Gemini
6. 用 `relay_client.py start/send` 自测

如果你要，我下一步还可以继续帮你做两件事中的任意一个：

1. **直接帮你打一个备份包**
2. **再给你写一份更短的“5分钟安装版”文档**
