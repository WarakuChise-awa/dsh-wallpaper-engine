# dsh-wallpaper-engine

把本机 Wallpaper Engine 的工程作为 [DeepSeek Harness](https://github.com/deepseek-ai/DeepSeek-Harness) 界面的背景：支持视频、WebGL 场景与静态预览，并可基于当前壁纸自动给界面着色。无需购买或订阅本插件；**使用场景壁纸仍需要用户自己安装并拥有 Wallpaper Engine**，本仓库不分发游戏素材或壁纸。

[![Wallpaper Engine on Steam](docs/steam-button.svg)](https://store.steampowered.com/app/431960/Wallpaper_Engine/?l=schinese)

> **Wallpaper Engine 本体需自行在 Steam 购买（AppID 431960）**。本插件不包含、不分发游戏本体或壁纸素材，与 Wallpaper Engine 的开发者无隶属或合作关系。

![主界面示例：壁纸背景上的新会话输入框使用淡紫色莫奈取色](docs/monet-panels-tinted.webp)

## 功能

- 扫描 Steam 创意工坊和 Wallpaper Engine 本地工程的 `project.json`，在 DSH 设置页中选择壁纸。
- 视频背景循环播放；场景背景由 `webwallgl` 实时渲染，可以作为**静音循环背景**播放（不响应鼠标、点击、键盘、滚轮等场景交互），也可以关闭场景播放，只保留一张预览图。
- 可调节界面不透明度（0%–100%）、背景模糊（0–32 px）和场景帧率（60/30/15）。
- 从当前壁纸的预览图提取柔和的“莫奈”式主色，为输入对话框、新会话按钮、会话环境面板、改动摘要与交付文件卡片着色；按主题文字颜色校验对比度，适配明暗主题。取色失败时使用内置配色。
- 不启动 Wallpaper Engine 可执行文件，不更改 Windows 桌面壁纸，不上传本机项目。

## 安装

**要求**：Windows、DSH `0.2.2-rc.3` 或 `0.4.x`（包中声明 `>=0.2.2-rc.3 <0.2.3-0 || >=0.4.0-alpha.2 <0.5.0`），以及本机的 [Wallpaper Engine](https://store.steampowered.com/app/431960/Wallpaper_Engine/?l=schinese)（需自行在 Steam 购买，插件不含本体）。其他 DSH 版本尚未逐一实机验证。

1. 下载本仓库（可使用 GitHub 的 **Code → Download ZIP** 并解压），进入包含 `package.json` 的 `dsh-wallpaper-engine` 目录。
2. 在 DSH 的「插件」管理器里选择本地目录安装，例如：

   ```text
   plugin_manager action=install_bundle target=<解压目录>\dsh-wallpaper-engine
   ```

3. 启用插件后重新加载 DSH 页面；打开「设置 → 动态壁纸」。
4. 打开「启用动态壁纸」，点击「重新扫描」，选择一张壁纸。

> 直接从 GitHub 下载时会得到带版本号后缀的 ZIP。解压后请选择目录里的 `package.json` 所在目录，而不是只选 ZIP；插件 ID 仍为 `@local/dsh-wallpaper-engine`。

## 版本兼容

| DSH 版本 | 验证情况 | 说明 |
| --- | --- | --- |
| `0.4.x`（含 `0.4.0-alpha.2`、`0.4.1-alpha.1`） | 接口已核对，0.4.0-alpha.2 已实机验证 | 路由使用 `auth: 'required'`；当前版本提供的右侧会话环境面板可用时一并着色。 |
| `0.2.2-rc.3` | 已在隔离运行时验证 | 设置页、视频背景、WebGL 场景、沙盒 iframe、扫描/设置 API 与莫奈取色均通过；客户端 bundle 可正常加载。使用与 0.4.0 相同的 `webServer.register`、`slots`、`locale` 与 `window.__ModuleLoader__.load` 接口，插件不依赖特定 React 18/19 API。 |

在 `0.2.2-rc.3` 上要注意两点：

- 该版本的右侧会话面板尚未出现，因此相关着色规则不会命中；对话框、新会话按钮、改动摘要和交付文件卡片沿用同一套取色规则。旧版 `--dsw-alias-label-caption` 的基线对比度低于 3:1，面板和卡片会在不把已有对比度再降低 0.1 以上的前提下轻微着色，因此比 0.4.0 上更浅，优先保证文字可读。
- 该版本的 `WebServer` **没有** `auth: 'required'` 这样的路由级认证选项；插件沿用相同的同源路由注册方式，不能在该版本上获得 DSH 0.4.0 的路由准入保护。旧版默认只监听 loopback，请保持这一默认设置，不要把 `0.2.2-rc.3` 的 DSH 暴露到不可信网络。

版本范围有意只覆盖 `0.2.2` 这一补丁线和 `0.4.x`；`0.2.3` 及以上较新的接口变化未包含在本次声明中。

## 场景与使用提示

- **视频**：从所选工程读取工程声明的视频文件，通过支持 Range 的同源路由循环播放；无预览的工程可能不显示在列表中。
- **场景**：开启「场景播放」时加载受限的 iframe，作为静音循环背景播放。包装页复刻 Aula Hub 2.9.0 的调用链：用 `webwallgl.createScene`（不是完整 `mount`）并传入 `fit`、`fps`、`autoQuality`、`renderDpr`，再 `load(httpSource(...))`。背景层和 iframe 均为 `pointer-events: none`，不向渲染器转发输入；不通过禁用 `AudioContext`/音频/媒体桥来静音，保持 webwallgl 默认的 0 音量。关闭时卸载 iframe 并退回预览图。页面隐藏会暂停视频或通知场景暂停，场景就绪后再同步一次当前可见状态。
  包装页的 `pong` 只表示 iframe 存活，不会被当作首帧已就绪；首帧 `ready` 超过 30 秒或场景报错时，若工程带预览图就保留预览图并在设置页显示错误与重试。场景资源带 ETag，`project.json` 缓存 60 秒、其他工程文件 10 分钟、渲染引擎 1 天；已知工程的文件请求不会因扫描 TTL 到期而触发整库重扫。
- **图片或网页类壁纸**：只使用工程预览图，不加载任意网页 HTML，不执行不受信任的网页脚本。
- 背景、文字可读性与壁纸卡片都由插件本机处理。若显示异常，先尝试恢复默认外观：**32% 不透明度、12 px 模糊**。
- 背景设置保存在 `$DSH_HOME/wallpaper-engine.json`，Windows 默认是 `%USERPROFILE%\.dsh\wallpaper-engine.json`；DSH 重启或换端口后不会丢失。

### 找不到壁纸

找不到 Steam 安装时，可设置环境变量 `DSH_WALLPAPER_STEAM_ROOTS`（多个根目录以英文分号 `;` 分隔），然后重启 DSH。插件会尝试注册表中的 Steam 路径、常见目录、`libraryfolders.vdf` 和各盘符的 Steam 目录。

## 已知限制

- 仅支持 Windows 的 Steam 安装方式；插件不打包 [Wallpaper Engine](https://store.steampowered.com/app/431960/Wallpaper_Engine/?l=schinese) 或其素材。
- 非视频/场景的工程只显示静态预览；暂不复刻从 `.tex` 提取高清静态图的步骤。
- 依赖 DSH 的 Web 插件接口与部分界面 DOM/主题令牌，DSH 更新后可能需要适配。`0.2.2-rc.3` 与 `0.4.0-alpha.2` 的接口和界面结构已核对；其他版本未逐一验证。
- 场景渲染依赖浏览器的 WebGL 支持。异常时关闭场景播放并刷新页面，或暂时停用插件。

## 安全与卸载

- 在支持路由级认证的 DSH（如 `0.4.0-alpha.2`）中，HTTP 路由要求 DSH 的登录态（`auth: 'required'`）；`0.2.2-rc.3` 的旧版 `WebServer` 不支持该选项，安全边界见[版本兼容](#版本兼容)。工程路径经过 `realpath` 校验，拒绝路径穿越和符号链接逃逸；工程文件只读。
- 不在仓库中保存壁纸、个人设置或登录凭据。
- 在 DSH 的插件管理器中禁用或移除插件，然后刷新页面；背景和其样式层会被移除，DSH 原生背景恢复。
- 本插件并非 Wallpaper Engine 或 DSH 的官方扩展；界面取色与场景引擎复刻借鉴了 Aula Hub 的公开可观察行为，相关研究笔记不随本仓库提供。

## 开发与贡献

代码以原生 ESM、React 客户端模块和 CSS 组织，无需安装第三方 npm 依赖：

```text
package.json / cordis.patch.yml  插件声明与 DSH 配置
index.js                          Host 路由、设置持久化
core.js                           Steam 库发现、工程扫描、路径安全
client.js                         背景层、设置页、主题取色
assets/scene.html                 WebGL 场景宿主
assets/engine/                    webwallgl 浏览器引擎
locale/                           中英文界面文案
scripts/                          无 Wallpaper Engine 也可运行的验证
```

运行校验（需带有现代 `node` 可执行文件的 Windows 环境；在包含 `package.json` 的目录中执行）：

```powershell
node scripts/test-wallpaper-core.mjs
node scripts/test-wallpaper-host.mjs
node scripts/test-wallpaper-client.cjs
node scripts/test-wallpaper-release.mjs
```

测试会用临时目录和测试夹具模拟 Host 与客户端，不要求本机安装 Wallpaper Engine，不会修改真实壁纸配置。若使用 Electron 的 Node 运行时，可先设置 `$env:ELECTRON_RUN_AS_NODE='1'`，再以 `$env:DSH_NODE_EXECUTABLE` 指定的可执行文件运行脚本。

`v0.6.0` 的兼容验证覆盖了 `0.2.2-rc.3` 隔离运行时和 `0.4.x` 接口核对，并按 Aula Hub 2.9.0 的 `createScene`/`renderDpr` 路径完成了无交互场景播放的接口桩测试与本机真实场景的 WebGL 出帧验证。加载链路回归中，扫描 TTL 过期后读取已知工程只用了约 8 ms（未触发整库重扫），Pixels 场景通过真实插件路由约 1.0 s 到达 `ready`；139 MB、336 MB、343 MB 场景包的 `ready` 时间约为 2.4–2.8 秒。没有改动日常使用的 profile 或壁纸设置。

修改 `client.js` 或在本地目录直接改文件后，请禁用再启用插件并重新加载页面。若开发环境运行了 `pnpm run dev:web`，观察热更新是否生效，再决定是否刷新。

## 许可与鸣谢

本插件代码以 [MIT License](LICENSE) 发布。场景渲染使用未修改的 [webwallgl 3.0.2](https://github.com/oneincase/webwallgl)，其 MIT 许可及署名见 [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md)。DeepSeek Harness 及 [Wallpaper Engine](https://store.steampowered.com/app/431960/Wallpaper_Engine/?l=schinese) 的版权、商标与许可归各自所有者，Wallpaper Engine 本体需在 Steam 单独购买；本仓库不包含其源代码或分发文件。
