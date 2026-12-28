---
title: 实战五：3D 整车与屏蔽线束 MoM + MTL 混合协同仿真
description: 删掉理想无限大地平面，导入 Feko 组件库里的 3D car back 车身与车顶 Tag Wire Antenna，做全波 MoM 与 1D MTL 线束的整车级混合仿真。
collection:
  profile: wiki
  id: feko-cable-emc
render:
  diagrams: mermaid
date: 2026-05-20 14:20:00
---

前面几章一直放在平坦的理想无限大地平面上算，适合看清基本物理现象；真到了项目里，线束都是贴着金属车身、底盘或机舱外壳走的。

这一章演示 **3D 全波 MoM + 1D 传输线 MTL** 的混合求解：导入一个 3D 汽车后车身和车顶天线（$125\text{ MHz}$），看车体散射怎么把天线波瓣扭歪，以及外部场怎么通过缝隙和腔体耦合进车内屏蔽线束。

## 单位换算与模型改动表

把上一章工程另存为 `automobile.cfx`。要和 3D 车身装配，**第一步先统一单位成米（`m`）**：

| 参数项 | 上一章（`mm` 体系） | 本章（`m` 体系） |
| :--- | :--- | :--- |
| **全局模型单位** | `mm` | **`m`（米）** |
| **参考地平面** | 无限大 PEC 地平面 | **直接删除**（改由 3D 车身金属底盘充当参考地） |
| **离地高度变量 $h$** | `7` mm | **`50e-3` m**（即 $50\text{ mm}$） |
| **单芯半径 / 绝缘厚度** | `2` / `0.5` mm | **`2e-3` / `0.5e-3` m** |
| **屏蔽层厚度** | `0.1` mm | **`0.1e-3` m** |
| **U 型路径坐标** | $(0,0,h) \to (100,0,h) \to (100,100,h) \to (0,100,h)$ | $(0,0,h) \to (100\text{e-}3,0,h) \to (100\text{e-}3,100\text{e-}3,h) \to (0,100\text{e-}3,h)$ |
| **线束耦合模式** | 无源 S 参数 | 改回 **`Irradiating`**（辐照接收） |
| **导入 3D 车身** | 无 | `Component Library` -> **`car back`** |
| **导入车载天线** | 无 | `Component Library` -> **`Tag Wire Antenna`**（$125\text{ MHz}$，位置 `(0, -0.4, 0.9)`） |

## 第一步：改线束尺寸与端接

### 1. 改单位、删无限大地平面

1. 全局单位从 `mm` 改成 **`m`**，不然导进来的车比例全错。
2. 在左侧树状图里**删掉 `Infinite Ground Plane`**——现在金属车身和底盘就是线缆的参考地，混合求解器会自动算它们之间的耦合。

### 2. 按米制改截面和路径

1. 高度变量改成 **`h = 50e-3`**（即 $50\text{ mm}$）。
2. `SingleConductor1` 线芯半径改 **`2e-3`**、绝缘层厚度 **`0.5e-3`**；屏蔽层厚度 **`0.1e-3`**。
3. U 型路径四个点（单位 `m`）：`(0, 0, h)` -> `(100e-3, 0, h)` -> `(100e-3, 100e-3, h)` -> `(0, 100e-3, h)`。

### 3. 删 S 参数端口，改回电阻和探头

切到 **`Schematic`** 视图，删掉上一章的 `Port 1` 和 `Port 2`（探头编号按实际 `example_5.pre` 工程为准）：

- **首端（`Connector 1`）**：`Pin 1` 接 **$240\ \Omega$**（`R2`）到 `Pin 3`；`Pin 2` 接 **$240\ \Omega$**（`R2_1`）并串联**电流探头 `P2`** 到 `Pin 3`；`Pin 3` 接车身参考地。
- **末端（`Connector 2`）**：`Pin 1` 接 **$360\ \Omega$**（`R1_1`）并并联**电压探头 `P1`** 到 `Pin 3`；`Pin 2` 接 **$360\ \Omega$**（`R1`）到 `Pin 3`；`Pin 3` 接车身参考地。
- 回 3D 主界面，把 `Cable Harness` 耦合模式改回 **`Irradiating`**。

![实战五：整车内双芯屏蔽线束原理图（3-Pin，P2 电流探头 / P1 电压探头）](https://gcore.jsdelivr.net/gh/ClassmateMao/blog-images/img/feko/feko-06-02-vehicle-schematic.png)

## 第二步：导车身和车顶天线

### 4. 导入 `car back`

顶部菜单 **`Home`** -> **`Component Library`**，搜索 **`car back`** 导入。

### 5. 导入 `Tag Wire Antenna` 并加电源

1. 再次打开 **`Component Library`**，导入 **`Tag Wire Antenna`**。
2. 工作频率填 **`125e6` Hz**，放置坐标（`Destination workplane`）设为 **`(0, -0.4, 0.9)`**，让它落在车顶偏后位置。
3. 在 **`Standard configuration`** 里给天线端口 **`Tag1Port1`** 加一个 **`Voltage Source`**。

![3D car back 车身、车顶 Tag Wire Antenna 与车内屏蔽线束半透明装配图](https://gcore.jsdelivr.net/gh/ClassmateMao/blog-images/img/feko/feko-06-01-car-antenna-harness-3d.png)

## 第三步：拆成两步跑求解

带 3D 车身后 MoM 矩阵计算量比前面大很多，建议分成两步算：

```mermaid
flowchart LR
  A["装配完成的 3D 整车 +<br/>1D 屏蔽线束混合模型"] --> B["阶段 A：单频点 125 MHz<br/>请求 3D Far Field"]
  B --> B1["Mesh + 并行求解<br/>观察车身散射畸变波瓣"]
  A --> C["阶段 B：删除 Far Field<br/>改回 30~300 MHz 宽带扫频"]
  C --> C1["务必重新划分 Mesh<br/>(防 ERROR 180)"]
  C1 --> C2["求解并绘制 P1 (电压) / P2 (电流)<br/>定位 60 & 85 MHz 谐振尖峰"]
```

### 阶段 A：单频点 125 MHz 远场

1. 频率设为 **`Single Frequency`：`125e6` Hz**。
2. 加 **`Far Field`** 请求：$\theta \in [-90^\circ, 90^\circ]$、$\phi \in [0^\circ, 180^\circ]$，步长 **`5°`**。
3. 点 **`Mesh`** 划网格，开启并行求解跑完。

{% note color:blue 计算开销 "导入 3D 车身后未知数大幅增加（标准网格下约 11,472 个金属三角形，单核约 10 分钟/频点），建议打开多核并行（Parallel Solver）计算。" %}

算完进 POSTFEKO 看叠加了车身的 3D 远场方向图：金属车体的反射和遮挡会把原本对称的天线波瓣挤偏变形（范围约 $-21\sim +9\text{ dBi}$）。

![POSTFEKO 125 MHz 整车 3D 远场总增益方向图（叠加 car back 车身网格）](https://gcore.jsdelivr.net/gh/ClassmateMao/blog-images/img/feko/feko-06-03-car-farfield-125mhz.png)

### 阶段 B：30～300 MHz 宽带线缆感应

1. **删掉 `Far Field` 请求**（宽带扫频带全场远场请求非常耗内存和时间）。
2. 把频率改回 **`30e6` ～ `300e6` Hz** 扫频。
3. **重新点一次 `Mesh`**，再启动求解。

{% note color:red 切扫频必重划网格 "改回 `30 MHz ~ 300 MHz` 后**必须重新执行 `Mesh`**。沿用 125 MHz 的旧网格在 30 MHz 低频点容易直接报 **`ERROR 180`** 节点脱落错误。" %}

跑完在 POSTFEKO 看 **`P1`（电压）** 和 **`P2`（电流）** 曲线，会在 **`60 MHz`** 和 **`85 MHz`** 附近看到明显的腔体谐振感应尖峰。

<!-- TODO_IMG: feko-06-04-car-cable-resonance.png -->
{% note color:amber 待补充图 "【可选补充 · `feko-06-04-car-cable-resonance.png`】当前 `example_5.bof` 里只存了阶段 A 的 125 MHz 单频点结果；30~300 MHz 宽带在 7,666 面元粗网格下本机跑 37 个频点约需 30 分钟，后续跑完再补上 `P1`/`P2` 曲线截图。" %}

## 小结

做到这里，Feko 线缆仿真的常用路子基本都过了一遍：为什么用 MoM + MTL 降维、无屏蔽线 RE/RS、屏蔽层厚度与趋肤深度扫描、双芯串扰 S 参数（避开手册第 33 页误加电源的坑），以及最后嵌进 3D 车身做整车级混合仿真。换到新能源汽车低压/高压线束、无人机或卫星舱体上，流程本身是通用的。
