# 动态壁纸 · Dynamic wallpaper for DSH

把 **Wallpaper Engine** 的本地壁纸铺在 DeepSeek Harness 客户端背景上，不改 Windows 桌面壁纸。

## 使用

1. 在 DSH 的 **插件** 页添加本目录（或通过插件市场/本地目录安装），启用 `@local/dsh-wallpaper-engine`。
2. 打开 **设置 → 动态壁纸**。
3. 打开「启用动态壁纸」，点击「重新扫描」。
4. 选一张壁纸。视频壁纸会循环播放；场景壁纸开启「场景播放」后作为**静音循环背景**渲染（不响应鼠标、点击、键盘、滚轮等场景交互），关闭后只显示工程预览图。
5. 帧率可选 60 / 30 / 15。场景播放关闭时不会创建场景 iframe，也不会继续渲染。
6. 「背景外观」里可调 **界面不透明度**（0%–100%，默认 32%，0% 时主界面与侧栏都完全透出壁纸）和 **背景模糊**（0–32 px，默认 12 px）。两个滑块即时生效并写入本地设置；不透明度只影响 `bg-base` 与侧栏底色，设置面板等浮层保持可读。
7. 对话框、侧栏顶部的「新会话」按钮，以及当前 DSH 版本提供的环境/改动摘要/交付文件卡片，都会从当前壁纸预览图提取两枚莫奈式柔和主色，并与主题纸张和文字颜色混合。对话框使用渐变，面板按层级使用不同深浅的着色；未专门写死的白底卡片通过 `bg-layer-1`、`card-fill`、`button-elevated-fill` 等主题令牌一起着色。旧版 `0.2.2-rc.3` 的说明文字基线对比度较低，面板和卡片的着色会更浅，但不会把已有对比度再降低 0.1 以上。
8. 着色会逐点校验主文字 ≥ 7:1、次文字 ≥ 4.5:1，并尽量保证三级文字 ≥ 3.2:1、说明文字 ≥ 3:1；不满足时自动降低颜色比例。壁纸或主题变化时自动刷新，取色失败时使用内置的蓝紫/豆沙色对。

### 壁纸自定义控制台

当前壁纸是场景时，设置页会出现「壁纸自定义控制台」。它读取该场景 `project.json` 声明的 `general.properties`，自动生成对应控件：

- 开关（`bool`）、滑杆（`slider`）、下拉选项（`combo`）、颜色（`color`）和文本（`textinput`）；
- 按画面镜头、音频感应、文字、鼠标、音乐和通用设置分组；
- 支持属性条件显示、当前修改数量状态和「恢复此壁纸默认值」；
- 每个属性按场景壁纸 ID 单独保存到 `$DSH_HOME/wallpaper-scenes/<id>.json`，切换壁纸时恢复各自的配置；
- 修改通过 `postMessage` 发送给场景 iframe；场景页销毁旧实例，并把用户值合并进项目元数据后重新创建渲染器，避免 `webwallgl 3.0.2` 的 `setProperties()` 热更新破坏复杂场景图层。不会写回工程文件。

只展示五种可编辑属性；`text`/`group` 类型的 HTML 说明、资源选择器和只读分组不会成为控件，说明文字也不会被当作文本值编辑。

## 它复刻了什么

Aula Hub 的壁纸功能把流程拆成三层：

| 层 | Aula Hub 的做法 | 本插件 |
| --- | --- | --- |
| 发现 | Electron 主进程 `wallpaper:scan` 找 Steam 库里的 `workshop/content/431960`、`myprojects`、`defaultprojects`，读取 `project.json` | Host 端 `core.js` 做同样的发现与分类，通过同源 `/dsh-wallpaper/api/scan` 返回 |
| 媒体 | 自定义 `aula-wallpaper://` 协议提供预览、视频、场景文件和场景页 | 同源 `/dsh-wallpaper/*` 路由，在支持路由认证的 DSH 版本带登录态校验、受限在工程目录内、支持 Range |
| 渲染 | 前端按类型渲染 `<img>` / `<video>` / `<iframe>`；场景包装页调用 `webwallgl.createScene`（不是完整 `mount`），传入 `fit`、`fps`、`autoQuality`、`renderDpr`，再 `load(httpSource(...))`；通过 `postMessage` 做就绪、心跳与暂停/帧率控制 | 同样的三态渲染；场景页按 Aula 2.9.0 的同一调用链使用 vendored `webwallgl 3.0.2`（MIT，见 `THIRD_PARTY_LICENSES.md`） |

与 Aula Hub 一致的关键行为：

- 不启动 `wallpaper64.exe` / `wallpaper32.exe`，不修改桌面壁纸。
- 只扫描 Steam `431960` 创意工坊目录和 Wallpaper Engine 的 `projects/myprojects`、`projects/defaultprojects`。
- 场景播放关闭时卸载场景页并退回预览图，停止 WebGL 渲染。
- 场景播放时按视频背景的方式循环。Aula 将背景层和场景 iframe 都设为 `pointer-events: none`，场景页使用不带宿主输入挂载的 `createScene`，所以鼠标、点击和滚轮不会进入场景；本插件沿用这一实现，不向渲染器转发 `pushPointer`，也不额外注入输入屏蔽层。场景音量保持 webwallgl 未设置音量时的默认值（0），不通过禁用 `AudioContext` 或关闭音频/媒体处理桥来“静音”，以免改变音频响应类场景的渲染结果。
- 场景包装页的 `pong` 只表示 iframe 存活，不会被当成首帧已就绪；首帧 `ready` 超过 30 秒或场景报错时，如果工程带预览图就继续显示预览图，并在设置页保留错误与“重试”按钮，不会让整个背景层直接消失。
- 场景资源带 ETag 与浏览器缓存（`project.json` 60 秒、其他工程文件 10 分钟、渲染引擎 1 天）。已知工程的文件请求不会因扫描缓存过期而再次触发整库扫描，因此场景首包尤其大包的第二轮加载不再重复走全库扫描和整包传输。
- 页面不可见时暂停视频，并向场景 iframe 发送 `pause`；恢复可见时继续。
- 选中的工程不存在、加载失败或扫描失败时，背景回退为 DSH 原生背景，并保留可见的状态提示；场景加载失败且工程带预览图时，会优先保留预览图而不是移除整个背景层。
- 背景透明度和模糊度可调；默认值比早期固定值更透（主界面 32%），并带 12 px 壁纸模糊以防前景文字被细节干扰。
- 对话框（`[data-composer-card]`）、会话环境面板（`[data-session-panel]`）、改动摘要与交付物卡片（`[data-changed-files]`、`[data-presented-file]`、`[data-turn-card]`）以及侧栏「新会话」动作按钮都使用同一组莫奈取色；切换壁纸或主题会自动重算，文字对比度不足时自动降低着色比例直到安全。

## 当前限制

- **网页类壁纸**（`type: "web"`，入口 `index.html`）只显示预览图，不加载任意网页 HTML。这是为了不把不受信任的网页脚本放进 DSH 的同源上下文。
- 场景关闭后使用工程预览图；本插件没有复刻 Aula Hub 从 `.tex` 提取高清静态图的步骤。
- 预览图直接由本地文件提供，没有生成缩略图缓存；首次打开 200+ 张壁纸时会按需加载图片。
- 只支持 Windows 上的 Steam 安装布局，依赖 `reg` 查询 Steam 路径；找不到时可设置环境变量 `DSH_WALLPAPER_STEAM_ROOTS`（多个路径用 `;` 分隔）后重启 DSH。
- 所有皮肤/背景布局最终取决于 DSH 的 `#root` 与 `--dsw-alias-bg-base` 令牌；如果未来的 DSH 改了根结构，壁纸层可能不再贴在应用内容下方。

## 安全与隐私

- 所有解析、扫描都在本机完成，不发送网络请求，不上传工程文件。
- 在 DSH `0.4.0-alpha.2` 中，HTTP 路由声明 `auth: 'required'`，与 DSH Web 的登录态一致。`0.2.2-rc.3` 的 `WebServer` 不支持路由级 `auth` 选项，插件仍以同源路由注册；该旧版默认只监听 loopback，请勿把它暴露到不可信网络。
- 任何文件路径都会规范化并验证 `realpath`，拒绝 `..`、绝对路径和符号链接逃逸。
- 工程文件只读；设置以插件自己的配置文件保存在 `$DSH_HOME/wallpaper-engine.json`（默认 `C:\Users\<用户>\.dsh\wallpaper-engine.json`），浏览器 `localStorage`（键 `dsh-wallpaper-engine:v1`）仅作为同源页面的即时缓存。这样 DSH 重启并换端口后配置也不会丢。
- 场景 iframe 只允许 `allow-scripts allow-same-origin`，背景层和 iframe 都以 `pointer-events: none` 隔离鼠标与触摸；DSH 额外用 `tabIndex=-1` 避免键盘焦点进入。场景页复刻 Aula 的 `createScene` 调用，不调用 `pushPointer`，也不开放宿主的输入/媒体控制桥。网页壁纸不会作为 iframe 加载。
- 场景页**没有**屏蔽 `AudioContext`、`audio` 或 `media` 选项，也没有向内嵌 iframe 注入 `inert`/事件盾；这些额外处理会改变 Aula 的正常渲染结果。场景脚本仍运行在 iframe sandbox 与渲染器的场景脚本沙箱中；`pointer-events` 只隔离用户输入，不替代浏览器与 DSH 的路由认证边界。

## 安装与卸载

在仓库根目录使用插件管理器安装本地目录：

```text
plugin_manager action=install_bundle target=D:\...\dsh-wallpaper-engine
```

或直接在 DSH 的 **插件 → 添加插件** 里选择本目录。

卸载/禁用后：`ctx.effect` 会注销路由与 locale 词条，React 卸载会移除 `body.dshwp-wallpaper-on` 类和壁纸层；DSH 原生背景恢复。

## 开发与验证

- Host 扫描逻辑在 `core.js`，可独立测试。
- 场景控制台属性解析、值规范化与条件判断在 `controls.js`。
- 场景页在 `assets/scene.html`，引擎文件在 `assets/engine/`。
- 场景页复刻 Aula Hub 2.9.0 从 `main.jsc` 常量池还原出的包装页逻辑：使用 `createScene` 场景播放运行时、`renderDpr` 保清晰度、350 ms 防抖的 DPR 重挂载，以及 `ready`/`pong`/`error`、`pause`/`resume`/`fps` 消息。已用本机真实场景工程在 Edge/WebGL 中验证到 `ready` 和非空画布输出，另有无依赖墙纸文件的接口桩测试。
- 加载链路回归由 [`scripts/scene_plugin_host_probe.mjs`](../../scripts/scene_plugin_host_probe.mjs) 覆盖：它挂载真实 `index.js` 的全部资源路由，在扫描 TTL 过期后读取已知工程，并通过插件路由加载 Pixels 场景。实测已知工程请求约 8 ms、场景约 1.0 s 进入 `ready`；139 MB、336 MB、343 MB 场景包在独立包装页测试中的 `ready` 时间约为 2.4–2.8 秒。
- 场景自定义控制台由 [`scripts/test_controls.mjs`](../../scripts/test_controls.mjs) 和 [`scripts/scene_controls_host_test.mjs`](../../scripts/scene_controls_host_test.mjs) 覆盖：属性类型/默认值/条件、按壁纸 ID 的读写、值范围校验、重置和非法输入。真实 WebGL 场景中通过 `scene-controls` 消息应用属性后触发完整场景重载，并验证了重载完成（`ready`/`properties applied`）。
- 客户端设置页与背景层在 `client.js`。
- 插件入口是 `index.js`；DSH 兼容范围由 `engines.dsh` 声明：`>=0.2.2-rc.3 <0.2.3-0 || >=0.4.0-alpha.2 <0.5.0`。已核对并验证 `0.2.2-rc.3`（隔离运行时的设置页、视频/场景背景、扫描/设置 API 与取色）和 `0.4.0-alpha.2` 系列（含 `0.4.1-alpha.1` 的接口核对）。`0.2.2-rc.3` 没有右侧会话环境面板，相关着色规则不会命中；其他版本未逐一实机验证。
- 修改 `client.js` 后，如果没有运行前端 `pnpm run dev:web` 监听，DSH 已打开页面不会自动刷新客户端 bundle；需要按一次 `F5` / 重新加载页面（或重启 DSH）再检查。

## 许可

本插件代码为 MIT。`webwallgl` 的 MIT 许可与署名见 `THIRD_PARTY_LICENSES.md`。
