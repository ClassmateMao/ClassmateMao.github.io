---
title: 开源了 Cable2FEKO：把 3D CAD 线束一键变成 FEKO 辐射仿真路径
categories:
  - 技术分享
tags:
  - Feko
  - 电磁兼容
  - 线缆仿真
  - Python
  - 开源工具
description: >-
  做机舱线缆 EMC 仿真时，手工往 FEKO Cable 模块里录三维坐标太费劲。项目验收后把当时应急的小脚本重构开源为
  Cable2FEKO v1.2，支持 STEP/DXF 解析、拓扑拆分、3D RDP 抽稀与一键导出 CADFEKO Lua
  脚本，并附 FEKO 2022.2 机舱辐射近远场实测。
render:
  diagrams: mermaid
abbrlink: 5e810cf9
date: 2026-12-30 00:15:00
---

之前做机舱线缆 EMC 仿真的时候，最费时间的就是往 Altair FEKO 的 Cable 模块里录线缆路径。直线还好，输两个端点就行；遇到过隔板孔的 3D 样条、螺旋线或者带三通的线束，手工填 `(X, Y, Z)` 坐标既慢又容易输错单位，导进去还容易和壳体对不上位置。

当时赶项目进度，顺手借助 AI 写了个小脚本应急。最近项目验收完了，趁着有空把整个工具重写了一遍，补上了 3D 预览、拓扑拆分、曲率抽稀和一键导出 CADFEKO Lua 脚本，整理开源到了 GitHub：**[Cable2FEKO](https://github.com/ClassmateMao/Cable2FEKO)**（当前版本 `v1.2`）。

![Cable2FEKO v1.2 启动画面](https://gcore.jsdelivr.net/gh/ClassmateMao/blog-images/img/cable2feko/04_cable2feko_splash.png)

下面记一下它的实现思路和几个容易踩坑的细节，再附上一套本机 **Altair FEKO 2022.2** 的完整实测（7 分支机舱线束导入 + 200 MHz 近远场辐射计算）。

---

## 一、整体链路：从 CAD 线束到 FEKO 仿真闭环

做这个工具的目标很明确：尽量把手工描点、单位换算、弯道抽稀和工程导入连成一条顺畅的自动化链路，少让仿真工程师在软件之间反复倒数据。

```mermaid
flowchart TD
    A["3D CAD 线束模型 (.stp / .step / .dxf)"] --> B["解析与单位识别 (OpenCASCADE / ezdxf + DXF 图层过滤)"]
    B --> C["无量纲自适应容差 + 拓扑分支重建 (三通 / 闭环 / 螺旋 / 短引线)"]
    C --> D["3D RDP 曲率抽稀 (直段精简、弯道保真) + 坐标对齐"]
    D --> E["CADFEKO .lua 脚本 / ASCII .txt (Tab / Comma / Space)"]
    E --> F["Altair FEKO 2022.2 (导入 CablePath + MTL/MoM 混合求解)"]
```

技术栈方面，为了兼顾跨平台可读性、Win11 高分屏体验和 Windows 离线发版，最终选了 **Python 3.10 + PySide6 (Qt 6) + OpenCASCADE (CadQuery) + ezdxf + NumPy**，再用 **Nuitka** 通过 GitHub Actions 云端自动编译打包，同时提供绿色便携 `.zip` 和单文件 `.exe` 两个版本。

---

## 二、v1.2 的几个核心功能与工程细节

![Cable2FEKO v1.2 主界面全景：提取 7 条舱内三维线束 + 交互式 ViewCube + Lua 导出区](https://gcore.jsdelivr.net/gh/ClassmateMao/blog-images/img/cable2feko/01_cable2feko_cabin_harness.png)

### 1. 多格式三维解析与 DXF 图层过滤

实际拿到的结构模型五花八门：结构同事给的通常是 `.stp / .step`，偶尔也会收到从总装图里导出的 `.dxf`。

- **完整实体支持**：DXF 侧覆盖了 `LINE`、`LWPOLYLINE`（含 `bulge` 圆弧段）、`POLYLINE`、`ARC`、`CIRCLE`、`ELLIPSE`、`SPLINE` 以及递归 `INSERT` 块引用；STEP 侧走 OpenCASCADE 内核解析空间曲线。
- **自动单位识别**：自动读取 DXF `$INSUNITS` 与 STEP `LENGTH_UNIT`（妥善处理了 OpenCASCADE 内部归一化为 `mm` 的坑），导出时支持在 `mm / cm / m` 之间自由换算。
- **DXF 图层过滤**：很多 DXF 文件里会顺手带上机箱轮廓、安装孔或文字标注图层。界面左侧可以直接勾选图层即时重建拓扑——比如在测试模型里取消勾选 `CABIN_OUTLINE` 参考图层，剩下的 7 条线缆立马干净利落：

![关闭非线缆参考图层 CABIN_OUTLINE 后纯净提取 7 条三维线缆](https://gcore.jsdelivr.net/gh/ClassmateMao/blog-images/img/cable2feko/03_cable2feko_dxf_layers.png)

### 2. 无量纲自适应拓扑重建

早期的简单脚本是用固定阈值（比如 `0.1 mm`）和四舍五入哈希去拼线段，结果一遇到米制单位模型或者恰好落在取整边界上的微小缝隙，同一根线缆就莫名断成好几截；遇到平行走线或十字交叉还容易误删或误拼。

现在的 `cable2feko/core/topology.py` 换了两套更稳的做法：

- **基于包围盒的无量纲容差**：根据模型包络尺寸自动推算端点吸附容差，配合空间网格并查集重构图论拓扑，准确识别端点与三通分叉点；
- **双向弧长采样几何去重**：避免误删贴近的平行线或交叉线，默认保留真实的短接地引线（如测试里 `14 mm` 的 `Chassis_Short_Stub` 不会被当成碎片吞掉）。

### 3. 3D RDP 曲率抽稀：直段稀疏、弯道保真

往 FEKO 里导路径并不是点越多越好——直线段塞进几十个共线点只会徒增模型复杂度，而如果用等步长均匀采样，又容易把急弯切平。

`Cable2FEKO` 用 **3D Ramer-Douglas-Peucker（RDP）** 算法按三维垂距误差抽稀：**直段只留极少控制点，弯道处自动保留密集节点，同时锁死首尾端点**。在界面里拖动抽稀滑块时，可以点亮「节点」并高亮任意分支，实时核对起点（绿）、方向箭头和终点（红）：

![高亮 Signal_S_Curve 展示 3D RDP 曲率抽稀节点：直段稀疏、弯道密集](https://gcore.jsdelivr.net/gh/ClassmateMao/blog-images/img/cable2feko/02_cable2feko_rdp_nodes.png)

### 4. 现代 CAD 风格 3D 视口与交互式 ViewCube

为了彻底甩掉笨重的 `matplotlib` 依赖、打包体积更轻，我直接用 **纯 NumPy + QPainter** 写了 `viewport3d.py`：

- 现代 CAD 风格 3D 视口与右上角 **交互式 ViewCube**，支持六面视图快捷切换（`1/2/3/4/7/8/0`）、正交/透视投影切换（`5`）；
- 无万向锁旋转、中/右键平移、以光标为锚点的平滑滚轮缩放、双击中键 / `F` 全图适配，全程保持 `1:1:1` 物理等比；
- 支持 **可选坐标偏移（ΔX/ΔY/ΔZ）与绕 X 轴旋转 ±90° / 180°**（解决不同 CAD 软件 `Y-Up` 与 `Z-Up` 的轴向差异），改动实时同步到 3D 视口和导出文件。

### 5. 一键导出 CADFEKO `.lua` 脚本（免逐条导入）

以前导出 `.txt` 还得在 CADFEKO 里一条一条手动创建 `CablePath`、再逐个选文件。`v1.2` 新增了直接面向 **Altair CADFEKO Lua API** 的脚本导出，同时保留 `Tab` / 逗号 / 空格三种 ASCII 点阵 `.txt` 供习惯手动导入的场景使用。

生成的 `.lua` 顶部自带可调变量，默认直接 **追加到当前已打开的 `.cfx` 工程**（没打开工程则自动兜底新建），不用反复切窗口：

```lua
-- Adjustable import settings
local MODE = "cable_path"              -- "cable_path" | "polyline" | "both"
local OFFSET_X = 0.000000
local OFFSET_Y = 0.000000
local OFFSET_Z = 0.000000
local EXTRA_SCALE = 1.0
local MODEL_UNIT = cf.Enums.ModelUnitEnum.Millimetres
```

---

## 三、FEKO 2022.2 端到端实测：金属机舱 7 分支线束辐射仿真

光跑单元测试心里不踏实，我在工程的 `tests/cabin_showcase/` 里搭了一套接近真实航电场景的综合测试工程，全部模型都在同一全局坐标系（单位 `mm`，`Z` 轴朝上）下生成：

- **金属设备舱壳体**：`600 × 360 × 220 mm` 敞口前低沿机箱，内含带 **双圆形过线孔**（下孔 `R=28 mm`、上孔 `R=24 mm`）的中隔板，以及电源箱 `PSU`、控制盒 `Controller` 和上层遥测箱 `Telemetry` 三个模块；
- **7 条复杂三维线缆**（仅由 `Cable2FEKO` 提取并导出）：覆盖 4 圈 3D 螺旋线、3D S 型空间样条、后壁椭圆闭环、T 型三通主干与双支线，以及 `14 mm` 短接地端子引线。

### 1. 拓扑提取与 4 种导出格式校验

| 分支名称 | 几何形态与走线特征 | 长度 (mm) | 原始点数 | RDP 45% 点数 |
| --- | --- | ---: | ---: | ---: |
| `Sensor_Helix` | 4 圈 3D 螺旋传感器线，盘旋升至遥测箱 | `504.41` | `257` | `116` |
| `Shield_Ground_Loop` | 贴合后壁的封闭 3D 椭圆屏蔽接地环路 | `369.40` | `105` | `47` |
| `Signal_S_Curve` | 3D S 型空间样条信号线，穿过上过线孔 | `367.15` | `73` | `33` |
| `Power_Trunk` | 电源主干线，穿过下过线孔至 T 型三通点 | `220.07` | `43` | `19` |
| `Power_Branch_B` | 三通支线 B，爬升至上层遥测箱 | `170.90` | `51` | `23` |
| `Power_Branch_A` | 三通支线 A，弯折接入控制盒 | `81.58` | `17` | `8` |
| `Chassis_Short_Stub` | `14 mm` 短接地端子引线（验证短线保留） | `14.00` | `2` | `2` |
| **合计** | **7/7 分支完整识别** | **`1727.51`** | **`548`** | **`248`** |

经 `3D RDP 45%` 抽稀后，总点数从 **`548` 点压缩至 `248` 点（减点 54.7%）**，弯道几何依然饱满贴合。

随后把仅由 `Cable2FEKO` 导出的 4 种文件直接丢进本机 **Altair CADFEKO 2022.2** 跑自动化导入校验（Python 坐标精度误差 `< 1e-4 mm`），实测日志如下：

```text
[STEP 1] Created new CADFEKO 2022.2 project (Unit: mm)
[PASS] Imported cabin_shell.stp successfully (1:1 mm scale)
[PASS] Executed Cable2FEKO exported Lua script: cabin_harness_feko.lua
[INFO] Total CablePaths in project after Lua import: 7
[PASS] TXT (Tab) parsed 19 pts and created CablePath successfully
[PASS] TXT (Comma) parsed 8 pts and created CablePath successfully
[PASS] TXT (Space) parsed 23 pts and created CablePath successfully
```

Lua 脚本一次性导入 **7/7 条 `CablePath`**，`Tab`、`Comma`、`Space` 三种 TXT 格式也全部解析成功并生成 `CablePath`。

### 2. 200 MHz 全波辐射仿真结果（MTL + MoM 混合求解）

紧接着在导入的工程里直接挑出穿过隔板孔的电源路径 `Power_Trunk → Power_Branch_A`（总长 `301.65 mm`），跑了一次完整的全波辐射仿真：

- **仿真配置**：工作频率 `200 MHz`（$\lambda = 1.5\text{ m}$），`1 mm` 单芯 PEC 线缆采用 **MTL + MoM 混合辐射求解**；`PSU` 端施加 **`1 V / 50 Ω` 电压源**，`Controller` 端接 **`50 Ω` 匹配负载**；机舱离散为 **`2146` 个金属三角面元**，`runfeko.exe` 零报错完成求解。

**近场结果**（舱口正上方 `Z = 250 mm` 平面，`31 × 21` 采样网格）：

- 峰值电场强度 $|E|_{\max} = 0.3445\text{ V/m}$（$110.74\text{ dB}\mu\text{V/m}$），受激线缆正上方与机箱前低沿绕射区都出现了明显的强场分布；
- 峰值磁场强度 $|H|_{\max} = 1.1205\text{ mA/m}$。

![Altair FEKO 2022.2 近场仿真结果：Z=250 mm 平面电场 |E| 与磁场 |H| 热力图](https://gcore.jsdelivr.net/gh/ClassmateMao/blog-images/img/cable2feko/05_feko_nearfield_z250.jpg)

**远场结果**（3D 全向球面 `5°` 步进）：

- 最大远场电场 $|E|_{\max} = 50.42\text{ mV/m @ 1 m}$（$94.05\text{ dB}\mu\text{V/m @ 1 m}$，按自由空间距离反比折算至 `3 m` 处约 $84.51\text{ dB}\mu\text{V/m}$）；
- 最大方向性系数 $D_{\max} = 4.44\text{ dBi}$，主瓣指向 $\theta = 25^\circ, \phi = 265^\circ$，主要从敞口机箱顶部 `+Z` 略向前低沿方向辐射，金属底板对下方（`-Z`）的屏蔽效果非常明显；
- 总辐射功率 $P_{\text{rad}} = 15.25\ \mu\text{W}$。

![Altair FEKO 2022.2 远场辐射方向图：XZ/YZ 极坐标切面与 3D 方向图主瓣](https://gcore.jsdelivr.net/gh/ClassmateMao/blog-images/img/cable2feko/06_feko_farfield_radiation.jpg)

---

## 四、使用建议与下载

{% note color:blue 坐标对齐小建议 "从 CAD 软件导出时，尽量把壳体（STEP）和线缆路径（STEP/DXF）放在同一装配体全局坐标系下导出；在 CADFEKO 里先打开包含壳体的 .cfx 工程，再运行导出的 .lua 脚本即可严丝合缝落位。如果遇到躺倒 90°，直接在 Cable2FEKO 的坐标偏移面板切绕 X 轴旋转 ±90° 即可。" %}

- **开源地址与下载**：[GitHub - ClassmateMao/Cable2FEKO](https://github.com/ClassmateMao/Cable2FEKO)（Releases 内直接提供 Win10/11 64 位绿色便携 `.zip` 与单文件 `.exe`，免配 Python 环境；综合测试模型与 FEKO `.cfx / .bof` 工程也在仓库 `tests/cabin_showcase/` 里）
- **欢迎交流**：如果你在更高版本的 FEKO（比如 2023/2024）里跑 `.lua` 脚本遇到 API 差异，或者有其他 CAD 格式 / 线束拓扑需求，欢迎在 GitHub 提 Issue，或者直接在评论区和 [留言板](/guestbook/) 交流。
