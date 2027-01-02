# 更新日志

## v0.7.0

### 壁纸自定义控制台

- 设置页新增当前场景的自定义控制台，读取 `project.json` 的 `general.properties`。
- 支持布尔开关、滑杆、下拉选项、颜色和文本输入，按镜头、音频感应、文字、鼠标、音乐与通用设置分组。
- 支持属性条件显示、已修改数量状态和「恢复此壁纸默认值」。
- 每个场景的属性值独立保存到 `$DSH_HOME/wallpaper-scenes/<id>.json`。
- 属性修改通过 `postMessage` 实时发送给场景 iframe，由 `webwallgl.setProperties()` 热更新，不重载场景包，不修改工程文件。

## v0.6.0

正式发布无交互场景播放版本。

### 场景播放

- 按 Aula Hub 2.9.0 的真实调用链复刻场景包装页：使用 `webwallgl.createScene`（不是完整 `mount`），显式传入 `fit`、`fps`、`autoQuality`、`renderDpr`，再加载 `httpSource`。
- 场景作为静音循环背景播放：背景层和 iframe 均为 `pointer-events: none`，不响应鼠标、点击、滚轮和键盘焦点；不再通过禁用 `AudioContext` 或关闭音频/媒体处理桥来静音。
- `renderDpr` 使用当前设备像素比，并在缩放改变 DPR 后重挂载；保留 `ready`、`pong`、`error`、`pause`、`resume`、`fps` 消息协议。

### 加载链路

- `pong` 只表示 iframe 存活，不再被误当成首帧已就绪；首帧 `ready` 超时设为 30 秒。
- 场景加载失败或超时时，如果工程带预览图就保留预览图，并在设置页显示错误与“重试”按钮。
- 已知工程的文件请求不再因扫描缓存 TTL 到期而触发整库重扫。
- 工程文件增加 ETag 与缓存：`project.json` 60 秒、其他工程文件 10 分钟、渲染引擎 1 天。

### 兼容

- `engines.dsh`：`>=0.2.2-rc.3 <0.2.3-0 || >=0.4.0-alpha.2 <0.5.0`。
- DSH `0.2.2-rc.3` 已在隔离运行时验证；`0.4.0-alpha.2` 已实机验证；`0.4.1-alpha.1` 已核对接口。
- `webwallgl` 3.0.2 未修改，MIT 许可与署名见 `THIRD_PARTY_LICENSES.md`。
