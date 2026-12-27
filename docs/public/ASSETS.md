# 网站素材来源

## 插件贡献者头像

插件目录使用以下 GitHub 公开头像的本地副本，统一按 48 × 48 显示，点击头像进入相应个人主页。插件图标另见 [平台图标记录](platforms/README.md)。

- [`contributors/Lanpropro.jpg`](https://avatars.githubusercontent.com/u/49327912?s=96&v=4)
- [`contributors/laplace-dragon.png`](https://avatars.githubusercontent.com/u/334279481?s=96&v=4)
- [`contributors/Mrhaimian.png`](https://avatars.githubusercontent.com/u/57253133?s=96&v=4)
- [`contributors/reon-nynes.png`](https://avatars.githubusercontent.com/u/269856396?s=96&v=4)
- [`contributors/Soraray.jpg`](https://avatars.githubusercontent.com/u/109157702?s=96&v=4)
- [`contributors/NieR4ever.png`](https://avatars.githubusercontent.com/NieR4ever?s=96&v=4)

同步时，新收录的社区作者按登记仓库所有者从 GitHub 获取 96 像素的公开头像并保存至 `contributors/`。已有本地头像会直接复用。

## 网站与软件界面

- `gongan.png`：全国互联网安全管理服务平台「网站详情」下载的备案编号图标原件（36×40 PNG），用于 ddmonitor.top 公安联网备案链接。

- `app-icon.png`：从软件仓库 `v1.0:assets/favicon.ico` 原样提取默认应用图标的 64×64 PNG，用于浏览器标签页、网站页头和软件演示。
- `app-badge.png` 用于首页封面的版本标签旁，原样提取自软件仓库 `v1.0:assets/app-icons/badge.ico` 中的 256×256 PNG。
- `logo.svg`：旧站标，来自软件仓库 `assets/logo.svg`。
- `screenshots/landscape.webp`：用户于2026-10-21替换的实际软件横屏截图，保留本地原图并转为1920×1064 WebP，裁去顶部16像素原生标题栏。
- `screenshots/danmaku.webp`：软件 `docs/overview5_Landscape_mode.png` 转为1920×1064 WebP，裁去顶部16像素原生标题栏。
- `screenshots/portrait.webp`：软件 `docs/overview2_Portrait_Mode.png` 转为1080×1702 WebP，裁去顶部26像素原生标题栏。
- 软件仓库中的原截图未改动；网站派生图仅裁去原生标题栏，保持内容的像素比例。这些图片来自项目现有文档，用于布局展示，不代表最新版本的每项控件。
- 平台图标复制自软件 `assets/platforms/`，具体出处见 `platforms/README.md`，仅用于识别平台。

软件仓库：https://github.com/Lanpropro/DD_Monitor_CE

## 比赛二路实录预览（2026-10-21）

- `videos/match-sync-recording.mp4`：复用软件仓库宣传片2工程 `videos/dd-monitor-ce-plugins-promo/assets/match-continuous.mp4`，上游为 `Video_reference/二路直播对齐.mp4` 的6–34秒，连续28秒。H.264 / 1920×1080 / 30fps / 无音轨 / faststart；仅压缩，不变速、不拼接、不补造界面。该派生素材已经不含原生标题栏。
- `videos/match-sync-poster.webp`：上述视频首帧。
- 章节：0–6秒对照画面，6–16秒偏移微调，16–23秒同步观看，23–28秒合并弹幕。沿用原工程 BRIEF.md 与 MEDIA.md 的说明：已有录屏展示手动微调，不能宣称为自动对齐成功实录。
- 视频来源在本地复用，默认静音，无新增音乐、外部服务或上传；原宣传片工程及素材未修改。

## 国内与海外插件视频展示（2026-10-21）

- `videos/domestic-live-recording.mp4`：复用宣传片2工程 `assets/domestic-apex-v7.mp4`，源录屏为 `Video_reference/国内apex1+5 重置.mp4` 的8.9–25.3秒。连续16.4秒，1＋5六窗，不替换格子、不变速。沿用该工程已去除原生标题栏的画面。
- `videos/global-live-recording.mp4`：复用宣传片2工程 `assets/global-stitched.mp4`，6.066667秒。九格分别来自 `海外平台九格增补.mp4` 和 `海外平台重录.mp4` 的独立时间段，详见原工程 `cell-selections.json`；这是宣传片剪辑，不代表同一时刻九路同时播放的性能。没有再拼接或改速。
- 两份网页视频均为 H.264 / 1920×1080 / 30fps / 无音轨 / faststart，封面 `*-poster.webp` 为对应视频首帧。
- 首页选择国内或海外直播后在原位播放对应录屏。切换到画面标注时，暂停录屏并展示下方列出的截图。

## 截图标注与二路交互（2026-10-22）

- `previews/domestic-live.webp`：从国内网页视频第10秒抽帧；`previews/global-live.webp`：从海外网页视频第4秒抽帧，避开开头的画面异常。
- `previews/match-sync.webp`：从二路网页视频第10秒抽帧。三张均为1920×1080 WebP，保持原画面比例。
- 国内六格、海外九格的名称、平台及热点范围集中在 `docs/data/platform-previews.json`；平台为 `null` 时显示“平台待确认”，待维护者提供对应关系后更新。
- 二路固定展示录屏中的主画面与对照来源，保留原截图真实弹幕；网页控件仅演示相对手动偏移及独立模拟音量，不连接直播、不执行实际同步、不播放声音。

- `previews/avatars/domestic-1.webp` 至 `domestic-6.webp`：按维护者确认的六格顺序，从软件 `cache/avatars/room/` 的抖音458897981613、斗鱼1667826、B站3990387、斗鱼6218591、斗鱼6490082、抖音744948120380头像缓存派生为96×96 WebP。仅复制头像图片，不复制账号配置。
- 国内格子身份由维护者于2026-10-22确认；海外02名称为“波風水雞”，平台由本地已有主播记录确认为Twitch。

- 二路自动演示更新：固定截图、真实弹幕及框选/局部放大共用34秒分段时间轴，虚拟光标、偏移和音量变化只为讲解操作；不提供手动控制。离屏及后台暂停，减少动态效果时显示静态说明。

- 首页二路预览使用 `videos/match-sync-recording.mp4` 原有连续 28 秒录屏。可跳到 0、6、16、23 秒的章节。开启同步标注后，框选与说明跟随媒体 `currentTime` 更新。三个录屏均在可见时静音循环，离屏或切到后台时暂停。启用减少动态效果后可手动播放。

## 画面墙位置调整（2026-10-22）

- 按位置编号顺序交换：20↔06、52↔07、42↔22、19↔09、08↔23、53↔08、15↔17。连续两次涉及08，最终08放原53、23放原08、53放原23。
- 交换表位于 `SplashWall.vue` 的 `IMAGE_SWAPS`；图片文件保持原始编号，观看体验部分的图片引用不受影响。第56格继续保留占位，等待补充素材。

## 第56张补全（2026-10-22）

- `wall/56.webp`：从软件仓库 `Video_reference/56.mp4` 第2秒抽帧，裁取唯一有内容的左上直播画面（原始3840×2160中的x=402、y=26、宽1120、高630），保持16:9比例输出1280×720 WebP。
- 补入桌面外圈末位与手机最后空位，保留前55张及此前交换结果。海外截图下方的剪辑说明按用户要求从页面移除；来源记录仍保留在本文件。

## 画面墙渐进加载（2026-10-22）

- 保留 `wall/01.webp` 至 `56.webp` 原图及现有排列；`wall/thumbs/` 为640×360 WebP（quality 78），56张合计约1.52MiB，原图合计约4.31MiB。
- `wall/preview.webp` 为448×288的7列×8行预览拼图（每格64×36，quality 35），约24.9KiB。同一文件用于所有格子的初始预览。
- 只在格子进入视口及96px缓冲区后加载清晰缩略图；鼠标靠近格子触发放大时加载对应原图。重复格子共用图片URL，浏览器可复用缓存。
- 更新原图后运行 `python tools/build_wall_previews.py`（需要Pillow），并一同提交生成的拼图和缩略图。原图不被覆盖，其他演示的引用保持不变。
- 上述数字为图片文件体积，实际首次访问耗时仍受网络及托管节点影响。

## 画面墙首访清晰度修复（2026-10-22）

- 上一版64×36的低清拼图会在弱网首次访问时停留过久，已移除拼图及其生成逻辑。
- 首屏中心5×5的25张图片直接在服务端HTML中输出src/srcset，中心9张使用high优先级，不再等待JavaScript或鼠标悬停才开始加载。
- 使用640w缩略图和1280w原图的响应式srcset，sizes与墙面格子宽度对应；大屏及高像素密度屏幕可直接选择1280w原图。图片完成下载后立即显示，不依赖额外load状态。
- 屏幕外其余图片仍由IntersectionObserver延后请求，拖动、排列及鼠标放大保持原有行为。缩略图更新命令仍为 `python tools/build_wall_previews.py`。
