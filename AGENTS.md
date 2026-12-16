# 项目交接说明(AGENTS.md)

本文件供 AI 代码工具(如 Google Antigravity)与后续维护者快速理解本项目。

## 项目是什么

一个以 **GitHub 仓库为存储**的在线音乐播放器,部署在 GitHub Pages。

- 在线地址:https://williamqaqq.github.io/music-box/
- 仓库:https://github.com/WilliamQAQq/music-box (公开,曲库约 986MB / 231 首)
- 纯前端静态项目,无框架、无构建步骤,按 `defer` 顺序加载模块化脚本(`window.__MusicBox`)。

## 文件结构

```
/ (仓库根目录,即 GitHub Pages 站点根)
├── README.md             GitHub 仓库中文展示主页
├── README_EN.md          GitHub 仓库英文展示主页
├── index.html            页面结构(维多利亚双栏沙龙、唱词卷轴、调音台浮层与队列抽屉)
├── style.css             样式(维多利亚黑胶留声机复古主题,响应式与触控适配)
├── manifest.webmanifest  PWA 应用清单(可安装桌面应用图标与元信息)
├── sw.js                 Service Worker(应用外壳 SWR 缓存、Range 音频离线缓存与 LRU 淘汰)
├── app.js                主控编排(视图筛选、Keyed DOM 队列/列表、播放调度、预加载与快捷键)
├── js/
│   ├── theme-init.js     零闪烁主题与护眼暗夜启动器(color-scheme/护眼低蓝光状态、系统监听与跨标签页同步)
│   ├── catalog-data.js   常量、流派映射、FNV-1a 指纹签名、分享哈希编解码、R2 地址解析、LRC 导出与检索工具
│   ├── user-state.js     用户个人状态管理(我的珍藏、最近聆听、断点续播、睡眠定时与 A-B 复读)
│   ├── library-loader.js 曲库清单加载器(music.json / Cloudflare R2 / Hybrid 混排 / GitHub API 兜底 / 设置弹窗)
│   ├── audio-fx.js       Web Audio DSP 引擎(黑胶/合成器分支、3 段 EQ、频谱 analyser 节点与 Crossfade/睡眠淡出总线)
│   ├── lyrics.js         LRC 时间轴解析、按需延迟加载(叠加 R2 lyrics.json)、唱词检索、双语切换与 .lrc 导出控制器
│   └── studio-ui.js      留声机调音台浮层(<dialog popover="auto">、黄铜实时 Canvas 频谱、EQ/混合/倍速/Crossfade/分享直链)
├── cloudflare-r2/        Cloudflare R2 对象存储只读防盗链网关与本地增量同步工具
│   ├── wrangler.toml     Wrangler 配置(绑定存储桶 music-box-audio、KV 配额状态 MUSIC_QUOTA_KV、15 分钟 Cron 与 80% 免费额度硬熔断参数)
│   ├── src/worker.js     只读流媒体网关 Worker(Origin/Referer 防盗链、单次 R2 读取优化、80% 免费额度熔断保护、/quota 监控与可选 HMAC 签名)
│   ├── worker.test.mjs   Node Worker 网关与配额熔断单测套件
│   └── sync_r2.py        本地大曲库增量上传同步脚本(强制 8.0 GiB 存储 80% 硬停止、读取 ID3/在线歌词并推送 KV 容量记录)
├── tests/
│   ├── verify.mjs        Node 单元测试套件(清单一致性、工具函数、状态持久化与回归保护)
│   └── e2e_smoke.mjs     Playwright 无头浏览器端到端验证(桌面、手机、iPad 与 R2 网关/混排实测)
├── music.json            音乐清单(前端主数据源:标题/歌手/专辑/风格/相对路径)
├── lyrics.json           全馆时间轴滚动歌词库(LRC 原文/双语译文/纯器乐标记)
├── music/                音乐文件(mp3 等,目前 231 首)
└── .github/
    ├── assets/           README 实机预览图
    ├── gen_music_json.py 清单生成脚本(扫描 music/ 并读取 ID3 标签与在线歌词)
    └── workflows/update-music.yml   GitHub Actions:push 音乐后自动重跑脚本
```

## 核心机制

1. 前端 `app.js` 启动后 `fetch("music.json")`(同源相对路径,`cache: no-store`)得到曲目列表并渲染。
   老访客有 localStorage 缓存时先秒开缓存,同时后台拉最新 `music.json`,有变化自动刷新列表(加歌后刷新页面即见)。
- 顶部展示「风格歌单、国歌军乐、TFR 专区、Laufey 专区与冬日圣诞专区」唱片集卡片(含「全部专区 / ♥ 我的雅集 / 🎷 沙龙流派 / 🎺 国歌军乐 / 🔥 TFR 专区 / 🎻 Laufey 专区 / 🎄 圣诞专区」切换,可一键整张播放或筛选进入歌单),列表支持「按风格 / 按作者 / 按专辑 / 全部」四种视图切换(默认"按风格")。
3. 点击播放时,`<audio>` 的 src 直接用 music.json 里的相对 URL(浏览器自动按页面域名解析)。
4. 若 `music.json` 缺失或为空,前端自动回退到 GitHub API(`git/trees`)列文件(有 60 次/小时/IP 限流,仅作兜底)。

## 日常操作

### 加歌(唯一常规操作)
```
把 mp3 放入 music/ 文件夹
git pull --rebase; git add .; git commit -m "music: xxx"; git push
```
push 触发 GitHub Actions → 重新生成 `music.json`(自动读 ID3 歌手/专辑)→ Pages 重新构建 → 刷新页面可见。
先 `git pull --rebase` 是因为 Actions 机器人可能已往远端提交过 `music.json`,不拉取会导致 push 被拒。

### 扩容加歌到 Cloudflare R2（突破 GitHub 1GB 容量上限 + 80% 零超额熔断）
- 已绑定 R2 存储桶 `music-box-audio`、KV 熔断状态库 `MUSIC_QUOTA_KV` 与只读网关 Worker `https://music-box-r2-gateway.chattsun268.workers.dev`（限 `https://williamqaqq.github.io` 访问，内置 80% 免费额度自动熔断：单日 >= 8 万次请求、单月 R2 Class B 读取 >= 800 万次、Class A 写入 >= 80 万次、或存储 >= 8.0 GiB 时自动返回 `503` 并零调用 R2）。
- 把新音频（可选放封面图与同名 `.lrc`）放入本地 `r2_music/` 目录（已在 `.gitignore` 中排除，不会进 Git）：
```
python cloudflare-r2/sync_r2.py --dir r2_music --dry-run   # 预演增量清单、80% 容量检查与歌词匹配
python cloudflare-r2/sync_r2.py --dir r2_music             # 仅上传新增/变更文件，超 8.0 GiB 自动拒传
```
- 紧急手动一键关停网关、查看配额、或绑定 GraphQL 官方账单遥测校准：
```
# 查看当前配额占用与熔断状态：在前端右上角「设置」弹窗展开「80% 零超额熔断监控（站内查询）」；或带 Origin 头请求 https://music-box-r2-gateway.chattsun268.workers.dev/quota（浏览器地址栏直接访问无 Origin 头会被防盗链拒绝返回 403）
npx.cmd wrangler deploy --config cloudflare-r2/wrangler.toml
npx.cmd wrangler secret put ACCESS_KEY --config cloudflare-r2/wrangler.toml          # 可选：私人口令模式
npx.cmd wrangler secret put CF_ANALYTICS_TOKEN --config cloudflare-r2/wrangler.toml  # 可选：Account Analytics:Read 令牌，用于每 15 分钟 Cron 对账（需同步配置 CF_ACCOUNT_ID）
npx.cmd wrangler secret put CF_ACCOUNT_ID --config cloudflare-r2/wrangler.toml       # 可选：Cloudflare 账号 ID（或在 wrangler.toml [vars] 配置）
```

### 改前端代码
改完 `index.html / style.css / app.js / js/*.js` 后,**必须同步递增 `index.html`、`sw.js`、`tests/verify.mjs` 与本文件里的缓存版本号(当前为 `?v=57` / `VERSION = "v57"`)**,否则浏览器或 Service Worker 会继续命中旧缓存。
推送前必须先跑完下方全部 3 套测试(`worker.test.mjs`、`verify.mjs`、`e2e_smoke.mjs`),并执行 `git pull --rebase` 再 `git push`(避免与 Actions 机器人提交冲突)。

### 运行本地测试与静态检查
```
node --test cloudflare-r2/worker.test.mjs
node --test tests/verify.mjs
node tests/e2e_smoke.mjs
```

### 手动重新生成清单(本地)
```
python .github/gen_music_json.py   # 需要 mutagen: pip install mutagen
```

## 注意事项 / 坑

- **工作流依赖 mutagen**:`update-music.yml` 里那行 `python -m pip install --quiet mutagen` 不能删,否则 Actions 生成的 music.json 丢失所有 ID3 歌手信息(曾因此出过事故)。
- **无 ID3 标签的文件 / 风格归类**:在 `.github/gen_music_json.py` 的 `MANUAL_ARTIST` 补歌手,`ARTIST_GENRE` / `MANUAL_GENRE` 维护风格歌单映射(无映射时自动按 ID3 `genre` 标签推断或归入"其他典藏")。
- **GitHub 限制**:仓库建议 <1GB、单文件 <100MB。当前曲库约 986MB(单曲最大约 15.5MB,.git 约 954MB,已接近 1GB 容量阈值，需严格保持工作树 < 995MB，后续如需大批量增补新歌建议优先走 Cloudflare R2 `sync_r2.py` 扩容或精简旧曲目比特率)。私有仓库无法免费启用 GitHub Pages,需保持公开。系统文件如 `desktop.ini` / `Thumbs.db` 必须由 `.gitignore` 排除，避免污染工作树。
- **浏览器缓存**:`music.json` 用 `no-store` 拉取(有本地缓存时先秒开缓存并后台静默更新),`sw.js` 对 HTML 导航请求采用 `networkFirst` 确保入口页不锁死旧版本;前端 JS/CSS 靠 `?v=` 版本号破缓存。
- **`hidden` 属性**:style.css 里有全局 `[hidden]{display:none !important}`,不要删,否则带 `display` 样式的元素(如横幅)用 `hidden` 隐藏不掉。
- **URL 编码**:前端用相对 URL(原样交给浏览器),API 兜底路径时按路径段 `encodeURIComponent`。
- **旧版 Safari / iPadOS 语法兼容**:前端脚本严禁使用 ES2022/ES2023+ 非变异/新增方法(`toSorted`、`toSpliced`、`toReversed`、`Object.hasOwn`),改用 `.slice().sort()` / `.slice()` / `Object.prototype.hasOwnProperty.call()`(由 `tests/verify.mjs` 静态守卫)。
- **Service Worker 缓存与安全边界**:`sw.js` 的离线音频 LRU 元数据必须留在无版本号的 `AUDIO_META_CACHE` 中(避免随 `VERSION` 升级被清空),任何读写前先 `await ensureLruHydrated()`;跨域音频缓存必须通过 `isAllowedAudioUrl()` 严格校检 origin 白名单,并始终跳过带 `?exp=&sig=` 的签名直链。
- **零超额与数据安全红线**:严禁削弱 R2 网关的 80% 免费额度硬熔断、Origin/Referer 防盗链或安全策略来换取性能;严禁未经用户明确同意删除 R2 存储桶中已有曲目(如用户手动上传的独立音频)。
- **DSP 与响度平衡原则**:背景声景必须作为衬底融入音乐、不得喧宾夺主;音效链需经 `masterLimiter` 防削峰杂音;R2 曲目保留无损 ReplayGain `gainDb` 响度均衡(`-16 LUFS` / `-1.0 dBTP` 上限,默认开启)。
- **验证口径诚实原则**:汇报音质、声道或歌词校准结果时只陈述工具实测数据(码率、声道、时长差、包络相关系数、LUFS),未逐首人工听验时须明确标注,不得将自动检测夸大为人工听感验证。

## 技术要点(app.js)

- 分组渲染与 Keyed DOM 复用:按 `genre` / `artist` / `album` 在列表中插入 `playlist-header` 吸顶标题(即便处于单一流派歌单内切换「按专辑」视图也保留专辑吸顶分组),列表行按 URL、队列行按 URL+出现序号复用 DOM 节点 (`replaceChildren`),避免筛选、收藏与队列调序重建整棵 DOM 树;清单变更比对使用 64-bit FNV-1a 指纹签名(`sig`)。
- 性能与离线优化:`lyrics.json` 采用真正按需延迟加载(首屏冷启动 0 歌词字节请求),`timeupdate` 仅在跨整秒边界时更新 `#curTime`;频谱 Canvas 基于 `contentvisibilityautostatechange` / 页面可见性 / 暂停状态自动停帧节能;通过 `sw.js` 提供仅限 `http:`/`https:` 的 Range 安全离线音轨缓存(兼容本地 `file://` 直接打开)。
- 个人雅集与留声机调音台:支持个人收藏(`♥` / `F` 键)、最近 45 首聆听历史、上次断点续播横幅、URL 分享直链(`#track=...&t=...`),以及 `<dialog popover="auto">` 顶层调音台(`E` 键,内置旧版 Safari/iPadOS `.studio-open` 固定定位降级兜底与 `max-width: 1120px` 平板双排播控适配):实时频谱、3 段 EQ + 预设、黑胶/合成器浓淡比例、0.75x–1.5x 保调倍速、0/2/4/6s Crossfade 曲间淡入淡出、睡眠定时(播完本曲/15/30/60 分钟渐弱停播)与 A-B 区间精听复读(`[ / ] / \`)。
- 循环三档:`none → all → one`;`repeat-one` 类给按钮加"1"角标。
- 播放顺序与队列抽屉(`order[]`/`pos`/`#queueDrawer`):点歌时以当前可见列表为上下文,随机模式使用 Fisher-Yates 洗牌;列表每行附 `♥` 与 `+` 下一首按钮,队列抽屉支持跳播、顶置下一首、移除、重洗与清空后续。
- 下一首智能预加载:起播稳定 1.4 秒后检查 `navigator.connection`(`saveData` / `2g` 跳过),利用离屏 `Audio` 预热下一首并自动释放解码器。
- 自然播完到列表末尾:列表循环则从头(随机模式重新洗牌),否则停止;手动点"下一首"在末尾回到开头。单曲循环只影响自然播完,手动切歌照常切。
- 播放出错自动跳下一首,连续 3 首失败即停止(防止断网时无限跳歌);`play()` 的 AbortError(切歌打断)不提示。
- 系统媒体键:Media Session API(初始化时注册一次,play/pause 分开处理);键盘:空格/方向键/N/P/M/L/V/S/R/Q/E/F/D/X/`/`/`?`/`[`/`]`/`\`,带 Ctrl/Alt/⌘ 时不拦截,设置弹窗与快捷键指南打开时只响应 Esc。
- 搜索匹配标题/歌手/专辑/风格/路径,支持空格分隔多关键词 AND 防抖检索与一键清空/随缘落针(`X`)/定位当前曲目。
- 生成脚本用 `mutagen.File(..., easy=True)`,mp3/m4a/flac/ogg 都能读歌手与风格标签。
- 模拟黑胶/合成器/无线电台/环境声景/均衡 DSP: Web Audio API 延迟创建上下文与节点,关闭后 140ms 自动断开节点与停振 LFO,零空转开销;无线电台模式支持六大调频波段(短波 SW / 长波 LW / 调频 FM / 甚高频 VHF / 航空 AIR / 航海 SEA)与六种电波干扰噪声模式(天电静电 / 邻频哨叫 / 障碍遮挡 / 磁暴雷雨 / 塔台底噪 / 纯净无噪);环境背景音支持五大声景(雨天 / 雷暴 / 野外声 / 城市声 / 壁炉声);并通过 `masterGain`、ReplayGain `gainDb` 自动响度均衡与软削峰限制器(`masterLimiter`)实现前级响度增益、150% 音量扩展、Crossfade 与睡眠定时 10 秒柔顺渐弱。
- 个人雅集支持跨标签页同步与 JSON 导出/导入备份恢复(`exportProfileData`/`importProfileData`)。
- localStorage 键:`gh-theme-mode-v1`、`gh-music-box-settings-v2`、`gh-music-box-cache-v2`、`gh-shuffle`、`gh-repeat`、`gh-view-v2`、`gh-volume`、`gh-lyrics-open`、`gh-lyrics-trans`、`gh-lyrics-live-v1`、`gh-vinyl-fx`、`gh-synth-fx`、`gh-radio-fx`、`gh-radio-tuning-v1`、`gh-ambient-v1`、`gh-favorites-v1`、`gh-recent-v1`、`gh-resume-v1`、`gh-eq-v1`、`gh-fx-mix-v1`、`gh-speed-v1`、`gh-crossfade-v1`、`gh-spectrum-v1`、`gh-loudness-norm-v1`、`gh-festive-fx-v1`。

## 交接对象

- 仓库已公开,任何人可查看/克隆。
- 如需写权限,把接收方加为仓库协作者,或将仓库转移到接收方账号。
