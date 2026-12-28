---
title: 逆向小蚁 4K 运动相机协议，用 Kotlin + Compose 重写一个 Android 控制端
categories:
  - 技术分享
tags:
  - 逆向工程
  - Android
  - 小蚁4K
  - Kotlin
  - RTSP
description: >-
  从反编译原厂 APK、真机抓包摸清安霸 7878 TCP JSON 协议与 RTSP 图传细节，到用 Kotlin + Jetpack Compose
  从零写出开源控制端 Yi4KCamera（v1.1.0）的完整踩坑复盘。
render:
  diagrams: mermaid
abbrlink: e6f10645
date: 2026-12-17 14:30:00
---

手头有一台老款 **小蚁 4K（YI 4K / Z16）** 运动相机，安霸 A9SE + IMX377 放到现在画质和体积依然够用，但原厂 App 早就停更，在 Android 14～16 上不是连不上就是闪退黑屏。

干脆把原版 `xiaoyi.apk` 静态反编译出来，结合真机（`Z16`，固件 `Z16V13L_1.10.9`）的抓包和 `adb logcat` 联调，把整套控制协议、主动推送、RTSP 图传和相册下载逻辑全部摸了一遍，然后用 **Kotlin + Jetpack Compose** 重写了一个控制端 **[Yi4KCamera](https://github.com/ClassmateMao/Yi4KCamera)**（已按 GPLv3 开源，目前发到 `v1.1.0`）。

这篇把协议本身和真机联调踩出来的坑集中整理一下，想自己折腾小蚁 4K / 4K+ 或其他安霸方案运动相机的话，照着这份资料基本不用再从头猜。

![小蚁 4K（Z16）实机与 AZ16-1 / 改电实验电池](https://gcore.jsdelivr.net/gh/ClassmateMao/blog-images/img/yi4k/yi4k-hardware-hero.jpg)

## 一、通信架构与 Android 高版本连不上的两个坑

小蚁 4K 开启 Wi-Fi 后会起一个无外网的 AP 热点（常见 SSID 形如 `YDXJ_xxxx_5G`），手机连上去之后，所有交互都走下面 4 条固定通道：

| 通道 | 协议 | 地址 / 端口 | 用途 |
| :--- | :--- | :--- | :--- |
| **控制信令** | TCP 长连接 | `192.168.42.1:7878` | JSON 控制指令、心跳保活、接收相机主动推送 (`msg_id: 7`) |
| **实时图传** | RTSP over TCP | `rtsp://192.168.42.1/live` | 实时取景副码流（默认 640×480 H.264） |
| **媒体服务** | HTTP | `http://192.168.42.1/DCIM/...` (80) | 照片/视频缩略图、原片下载、HTTP Range 点播 |
| **数据通道** | TCP | `192.168.42.1:8787` | 固件升级包等二进制流传输 |

```mermaid
flowchart LR
  APP["Yi4KCamera (Android)"] -->|"bindProcessToNetwork(Wi-Fi)"| NET["相机热点 192.168.42.x"]
  NET -->|"TCP 7878 (JSON)"| CTRL["指令 / 状态 / 推送"]
  NET -->|"RTSP over TCP"| STREAM["LibVLC 实时监看"]
  NET -->|"HTTP 80 (Range)"| ALBUM["相册缩略图 / 点播 / 下载"]
```

在 **Android 9～16** 上写客户端，有两个系统级限制不处理根本连不上：

1. **必须绑定进程到相机 Wi-Fi**：相机热点没有外网，新版本 Android 会判定它无 Internet 能力，把 Socket 和 RTSP 流量悄悄切回 4G/5G。必须用 `ConnectivityManager.requestNetwork` 申请 `TRANSPORT_WIFI`（移除 `NET_CAPABILITY_INTERNET`），在回调里调用：

```kotlin
connectivityManager.bindProcessToNetwork(network)
```

只有绑定成功后，Java `Socket`、`HttpURLConnection` 和 `LibVLC` 底层 C/C++ 的 `live555` Socket 才会老老实实走相机 Wi-Fi。

2. **放开明文 HTTP**：相机文件服务是纯明文 `http://192.168.42.1/...`，`AndroidManifest.xml` 里必须加 `android:usesCleartextTraffic="true"`。

## 二、反编译定位思路与 7878 协议规范

反编译 `xiaoyi.apk` 后，按 `192.168.42.1`、`7878` 和 `msg_id` 顺藤摸瓜，核心逻辑主要集中在三个类里：

- `com.yiaction.common.util.Constant`：拍照与录像模式字符串枚举（最靠谱的参数字典）。
- `com.xiaoyi.camera.controller.a`：连接管理器，包含 `case 257` 握手解析型号（`Z16` / `Z18` / `Z13`）、`case 3` 全量设置解析以及 Android 23+ 的网络绑定。
- `com.xiaoyi.camera.g`：指令发送中枢，封装了所有 `msg_id` 和 `msg_id: 7` 推送监听。

### 会话生命周期

```mermaid
sequenceDiagram
  participant A as Android App
  participant C as Yi 4K (7878)
  A->>C: 257 握手 (token=0)
  C-->>A: rval=0, param=Token, model=Z16
  A->>C: 259 开启预览流 (none_force)
  C-->>A: rval=0 (随后启动 LibVLC 拉 RTSP)
  A->>C: 261 注册本机 IP (TCP)
  A->>C: 3 获取全量设置 / 2 同步相机时间
  A->>C: 13 查电量 / 5 查 SD 卡剩余与总空间
  loop 每 5000ms
    A->>C: 16777244 心跳保活
    C-->>A: rval=0
  end
  C-->>A: 7 主动推送 (物理按键 / 拍照完成 / 电量变化)
  A->>C: 258 结束会话释放 Token
```

### 两条必须遵守的底层传输铁律

1. **括号深度状态机拆包**：7878 端口发的是纯 UTF-8 JSON，**既没有长度头，也没有换行符**。相机经常把多条推送粘在一个 TCP 包里（`{"msg_id":7,...}{"msg_id":2,...}`），也会把 `msg_id: 3` 的 2～3 KB 全量配置拆成好几段发。必须在读循环里维护 `{` / `}` 嵌套深度（同时跳过字符串引号和 `\"` 转义），每当顶层深度归 `0` 才切出一个完整 JSON（对应工程里的 `JsonStreamExtractor.kt`）。
2. **严格一发一收串行队列**：安霸固件同一时刻只能稳稳处理一条指令。并发往 7878 写两条指令，轻则回包延迟 5 秒以上，重则直接丢包。必须用 `Mutex` 把整个“发送 → 等待匹配 `msg_id` 回包”锁成串行。

### 高频 `msg_id` 速查表

| `msg_id` | 用途 | 关键说明 |
| :--- | :--- | :--- |
| **`257`** / **`258`** | 握手 / 关闭会话 | 握手固定 `token: 0`，返回 `param` 即会话 Token；退出不发 `258` 下次容易报 `rval: -3` |
| **`259`** / **`260`** | 开启 / 停止预览流 | 参数 `"none_force"`，**必须收到 `259` 成功后再拉 RTSP** |
| **`1`** / **`2`** / **`3`** | 查单项 / 改单项 / 查全量 | `msg_id: 3` 返回近百个单键值对组成的 `JSONArray` |
| **`9`** | 查设置项可选值 | 传入任意 key（如 `video_resolution`）动态拿固件支持的 `options` 列表 |
| **`513`** / **`514`** | 开始 / 停止录像 | 启停录像后编码器会重置，需延时重启 VLC |
| **`16777220`** | **通用拍照（Z16 首选）** | 带模式与参数字符串，见下文坑 1 |
| **`16777238`** / **`16777241`** | 停延时拍 / 录像中抓拍 (PIV) | 仅在 `piv_enable == "on"` 时支持录像抓拍 |
| **`13`** / **`5`** | 查电量 / 查 SD 卡空间 | `msg_id: 5` 返回单位为 **KB**，不是 Bytes |
| **`1282`** / **`1281`** | 列文件目录 / 删除文件 | 路径前缀 `/tmp/fuse_d/DCIM/`，支持 `from`/`to` 分页 |
| **`16777244`** | 心跳保活 | 每 5 秒发一次 |
| **`7`** | 相机主动推送 | `setting_changed`、`photo_taken`、`start_video_record`、`battery` 等 |

## 三、真机联调踩过最痛的 5 个坑

### 坑 1：拍照发 `770` 报错，发 `769` 会超时

看旧资料很容易直接去发 `770` 或 `769` 拍照，但在 Z16 真机上实测结果完全不一样：

- 发 `msg_id: 770`：直接返回 `{"rval":-14,"msg_id":770}`（不支持）；
- 发 `msg_id: 769`：相机确实会拍，但回包里的 `msg_id` 却写成了 **`16777220`**，导致按 `769` 等回包的串行队列直接超时。

**正确做法**：全部拍照模式统一发 **`16777220`**，把模式和选项用分号拼在 `param` 里：

```json
{"msg_id":16777220,"token":5,"param":"precise quality;off"}
{"msg_id":16777220,"token":5,"param":"precise self quality;10s"}
{"msg_id":16777220,"token":5,"param":"burst quality;10 p / s"}
{"msg_id":16777220,"token":5,"param":"precise quality cont.;10.0 min"}
```

### 坑 2：RTSP 黑屏、丢包与改参数后画面卡死

实测用 `libvlc-all:3.6.0` 拉 `rtsp://192.168.42.1/live`，以下三点少一个都容易黑屏：

1. 启动参数必须带上 **`--rtsp-tcp`** 和 **`--network-caching=200`**，默认 UDP 在不少手机上会直接 `no data received in 10s, aborting`；
2. Jetpack Compose 里要包原生 **`SurfaceView` + `SurfaceHolder.Callback`**，不要用 `TextureView` 模式；
3. 每次**切模式、改分辨率/FOV/防抖、开始或停止录像**后，相机底层 ISP 会重置推流，客户端必须延时 `300～500ms` 主动重连 VLC，再配一个断流看门狗兜底。

### 坑 3：9 种拍摄模式字符串对空格和标点极其敏感

这组参数全是在 Z16 真机上验证过的，多一个空格、少一个后缀单位都会静默失败。切换大类时也不能直接跳，必须走 **`514 停录 → system_mode → rec_mode / capture_mode → 3 刷新状态 → 259 开流 → 重启 VLC`**：

| 大类 (`system_mode`) | 子模式 | `param` 值 | 对应快捷设置项与格式示例 |
| :--- | :--- | :--- | :--- |
| `record` | 普通录像 | `record` | `video_resolution` / `3840x2160 30P 16:9` |
| `record` | 延时录像 | `record_timelapse` | `timelapse_video` / `0.5`（纯数字秒） |
| `record` | 慢动作 | `record_slow_motion` | `slow_motion_res` / `1280x720x8` |
| `record` | 循环录像 | `record_loop` | `loop_rec_duration` / `5 minutes`（带 `minutes`） |
| `record` | 录像+拍照 | `record_photo` | `record_photo_time` / `10` |
| `capture` | 普通拍照 | `precise quality` | `photo_size` / `12M (4000x3000)` |
| `capture` | 定时拍照 | `precise self quality` | `precise_selftime` / `5s`（带小写 `s`） |
| `capture` | 连拍 | `burst quality` | `burst_capture_number` / `3 p / s`（斜杠两侧带空格） |
| `capture` | 延时拍照 | `precise quality cont.` | `precise_cont_time` / `0.5 sec`（注意 `cont.` 末尾的点） |

### 坑 4：千万别硬编码设置项和分辨率

小蚁 4K 在不同分辨率和帧率下，防抖（EIS）、畸变校正（Dewarp）、自动低光、录音模式是否可用是动态联动的。与其在代码里写死一堆互斥表，不如：

- 选项列表统一用 **`msg_id: 9`** 向相机实时查询；
- 可编辑状态直接读取相机全量配置和 `related` 联动推送里的能力标志（如 `dewarp_support_status`、`eis_support_status`、`support_auto_low_light`、`sound_effect_support`）。

### 坑 5：相册缩略图、MP4 时区偏移与无电池供电识别

- **缩略图与代理流**：照片直接拼 `?type=thumb`；视频把 `.MP4` 换成 `.THM`。如果遇到缺失 `.THM` 的视频，走 HTTP `Range` 分块抽帧并在 `cacheDir/thumb_cache` 做磁盘缓存，二次进相册秒开；`YSXJ` 慢动作预览优先走 `.SEC` 副码流，下载时拉原片。
- **UTC 时区偏移**：小蚁录出来的 MP4 元数据时间戳存在 UTC 偏移，下载写入系统 `MediaStore` 时需要顺手修正，不然系统相册里的排序会差 8 小时。
- **热插拔无电池识别**：通过 `battery`、`adapter_status` 与供电报文组合判断，插线充电显示百分比，拔掉电池走外部供电时识别为 `⚡外部供电(无电池)`。

## 四、最终成品：Yi4KCamera（v1.1.0）

把上面整套协议封装稳之后，顺手把平时拍素材、看回放和手机出片的功能也一起做进了 App 里：

![Yi4KCamera v1.1.0 实机界面：实时监看、30fps 峰值对焦与 3D LUT / EXIF 水印工作台](https://gcore.jsdelivr.net/gh/ClassmateMao/blog-images/img/yi4k/yi4k-app-showcase.jpg)

```text
app/src/main/java/com/sportcamera/yi4k/
├── network/    # 7878 长连接、Mutex 串行队列、JSON 状态机拆包、Wi-Fi 进程绑定
├── model/      # 相机状态模型、全中文参数目录、两级分辨率分组与能力约束
├── monitor/    # 实时亮度直方图、过曝斑马纹、30fps 峰值对焦分析
├── album/      # HTTP Range 媒体源、本地回环代理、MediaStore 状态同步与下载
├── export/     # 9 套内置 3D LUT / .cube 导入、EXIF 徕卡水印、无损快剪 & GLES 渲染
└── ui/         # Jetpack Compose 取景、横屏适配、相册与本地素材直编工作台
```

几个实际用下来比较顺手的设计：

- **专业监看辅助**：实时画面上可叠加三分线（16:9 / 4:3 自适应）、中心十字、亮度直方图、过曝斑马纹和峰值对焦（红/绿高亮），横屏下日志独立在右侧栏不挤占画面。
- **本地高清优先**：结合系统 `MediaStore` 校验已下载状态，下载过的视频直接播本地高清原片（不走低码流代理），系统相册删掉后切回 App 自动同步状态。
- **出片工作台 & 本地素材直编**：不用连相机也能从首页直接挑手机本地照片/视频编辑——支持区间裁剪（无调色/水印时走 `MediaExtractor + MediaMuxer` 无损快剪，加了效果走 OpenGL ES 3.0 + `MediaCodec` 硬件渲染）、9 套预设 LUT + 自定义 `.cube`、自动读 EXIF 的徕卡风水印与自定义 PNG 水印，预览区右下角可以**按住看原片**对比。

{% note color:blue 开源地址 "完整源码（Kotlin + Jetpack Compose，含单元测试与 Release 说明）已按 **GPLv3** 协议开源在 GitHub：[ClassmateMao/Yi4KCamera](https://github.com/ClassmateMao/Yi4KCamera)。如果你手里也有小蚁 4K / 4K+，欢迎去提 Issue 或一起折腾。" %}

## 五、后面还打算折腾什么

软件和硬件上其实还有不少好玩的坑可以继续挖：比如结合徒步 GPX 轨迹做速度/海拔 HUD 叠层、写脚本实现日转夜渐进调参的“圣杯延时”；硬件上则是拆旧电池保留保护板和 NTC 做假电池直供（5V 降压到 4.1V），再配个 3D 打印的带风扇散热兔笼，彻底解决 4K 长录过热关机的问题。等后面落地了再单独记录。
