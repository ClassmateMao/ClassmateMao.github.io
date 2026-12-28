---
title: 实战四：多芯屏蔽线束串扰（Crosstalk）与 S 参数提取
description: 构建双芯屏蔽线束并提取双端口 S 参数矩阵评估线间隔离度，纠正 Feko 官方 PDF 手册第 33 页误加电压源导致非无源的错误。
collection:
  profile: wiki
  id: feko-cable-emc
render:
  diagrams: mermaid
date: 2026-05-20 14:16:00
---

外层屏蔽网挡的是外部场，管不了**同一捆线束里的互相串扰（Crosstalk）**。比如开关电源线和传感器信号线并排包在一层屏蔽里，高频分量会通过寄生电容和互感直接耦合到邻线上。

这一章把上一章改成双芯屏蔽线束，提取双端口 **S 参数**（$S_{11}$、$S_{22}$、$S_{21}$）看隔离度，同时标出 **Feko 官方 PDF 教程第 33 页里的一处错误**。

## 改动与 3-Pin 接线表

| 修改项 | 设定值 / 操作 |
| :--- | :--- |
| **清理外部激励** | 删除所有 `Plane wave source` 以及近场/远场请求 |
| **离地高度变量** | 将 $h$ 从 `5 mm` 修改为 **`7 mm`** |
| **线束重组 (`Bundle1`)** | 内部放入 **2 根** `SingleConductor1`（`Signal 1`、`Signal 2`），外层套 `CableShield1`（`Signal 3`） |
| **连接器扩容** | `CableConnector1` 与 `CableConnector2` 均扩展至 **3 Pin**，一一映射 `Signal 1 / 2 / 3` |
| **S 参数请求** | `Multi-port S-Parameters`，激活 `Port 1` 与 `Port 2` |
| **端口参考阻抗** | `Port 1`：**`240 Ω`**；`Port 2`：**`360 Ω`** |

## 操作步骤

### 1. 升级成双芯屏蔽线束

双击编辑 **`Bundle1`**，把里面的单导体加到**两根** `SingleConductor1`，外层继续套 `CableShield1`。截面里两根芯线分别是 **`Signal 1`**、**`Signal 2`**，屏蔽层变成 **`Signal 3`**。

![双芯屏蔽线束精确比例截面图（Bundle1，Signal 1/2 双芯 + Signal 3 铜屏蔽层）](https://gcore.jsdelivr.net/gh/ClassmateMao/blog-images/img/feko/feko-05-01-bundle-2core-crosssection.png)

### 2. 连接器改成 3 Pin

分别把 **`CableConnector1`**、**`CableConnector2`** 扩到 **3 Pin**，在 **`Cable instance`** 里按顺序映射：

- `Signal 1` -> **`Pin 1`**
- `Signal 2` -> **`Pin 2`**
- `Signal 3`（屏蔽层） -> **`Pin 3`**

### 3. 接双端口 S 参数测试网络

切到 **`Schematic`** 视图，按对角方式跨接两个端口：

```mermaid
flowchart LR
  subgraph L["左端 Connector 1"]
    R1["240 Ω 接地"] --- C1P1["Pin 1"]
    P1["Port 1<br/>(+Pin2 / -Pin3)"] --- C1P2["Pin 2"]
    P1 --- C1P3["Pin 3 · 接地"]
  end
  subgraph R["右端 Connector 2"]
    C2P1["Pin 1"] --- P2["Port 2<br/>(+Pin1 / -Pin3)"]
    C2P2["Pin 2"] --- R2["360 Ω 接地"]
    C2P3["Pin 3 · 接地"] --- P2
  end
  C1P1 ===|"Signal 1"| C2P1
  C1P2 ===|"Signal 2"| C2P2
  C1P3 ===|"Signal 3 (铜屏蔽)"| C2P3
```

1. **左端（`Connector 1`）**：`Pin 1` 接 **$240\ \Omega$** 到 `Pin 3`；`Pin 2(+)` 与 `Pin 3(-)` 之间接 **`Cable Port 1`**；`Pin 3` 接地。
2. **右端（`Connector 2`）**：`Pin 1(+)` 与 `Pin 3(-)` 之间接 **`Cable Port 2`**；`Pin 2` 接 **$360\ \Omega$** 到 `Pin 3`；`Pin 3` 接地。

![实战四：双芯屏蔽线束 S 参数测试原理图（3-Pin，Port 1 240 Ω / Port 2 360 Ω）](https://gcore.jsdelivr.net/gh/ClassmateMao/blog-images/img/feko/feko-05-02-sparam-schematic.png)

## 避坑：官方手册第 33 页别照做

{% note color:red 官方教程勘误 "Altair Feko 原版 PDF 手册第 33 页底部写了一句 *\"Add Voltage source between pin 2 and pin 3...\"*（让你再加电压源）。**这一步是错的，千万别加。**" %}

原因很简单：

- **提 S 参数要求网络是纯无源的**。选了 `Multi-port S-Parameters` 后，求解器会自己轮流给每个激活的 `Port` 加归一化激励，不需要也不能再外加电源。
- 如果 `Excitations` 里留着两个 `1 V` 的 `Voltage Source`，它们会额外往网络里灌能量，算出来的 **$|S_{11}|$、$|S_{22}|$ 会大于 $0\text{ dB}$**（不满足无源能量守恒），**$S_{21}$** 也会明显偏大。

运行前习惯性点开左侧 **`Excitations`** 确认里面是空的就行。

### 4. 设置 `Multi-port S-Parameters` 并求解

1. 顶部菜单点 **`Multi-port S-Parameters`**。
2. 勾选激活 **`Port 1`** 和 **`Port 2`**。
3. 参考阻抗分别填 **`240 Ω`** 和 **`360 Ω`**（跟终端电阻对应）。
4. 确认 `Excitations` 为空，跑求解。

## 看结果：$S_{21}$ 隔离度

在 POSTFEKO 里把 **`S11`**、**`S22`**、**`S21`**（单位 dB）画在一起：

- **`S21` 的含义**：从 `Port 1`（`Signal 2`）进去的能量，有多少串到了 `Port 2`（`Signal 1`），越负隔离越好。
- **整体水平**：$30\sim 240\text{ MHz}$ 大部分频段在 **$-24\sim -33\text{ dB}$** 之间（泄漏功率不到千分之一）；在 $270\text{ MHz}$ 和 $295\text{ MHz}$ 附近的耦合峰处抬升到约 **$-20.5\text{ dB}$**。
- **深谷位置**：约 **$283\text{ MHz}$** 处 **`S21` 跌破 $-34\text{ dB}$**，同时 $S_{11}$ / $S_{22}$ 也下探到 $-12\sim -14\text{ dB}$——这是该电长度下驻波与耦合相位抵消形成的局部陷波。

![POSTFEKO 双芯屏蔽线束 S11 / S22 / S21 曲线（dB，无 > 0 dB 非无源异常）](https://gcore.jsdelivr.net/gh/ClassmateMao/blog-images/img/feko/feko-05-04-s21-crosstalk-curve.png)

导出的 `.s2p` Touchstone 文件可以直接丢进 ADS 或 SPICE 里做后续电路级仿真。

> 前几章都在理想无限大地平面上算。最后一章把“地板”拆了，把这捆双芯屏蔽线塞进真实的 **3D 汽车模型**里算整车级混合耦合：[实战五：3D 整车与屏蔽线束 MoM + MTL 混合协同仿真](/wiki/feko-cable-emc/06-vehicle-level-emi/)
