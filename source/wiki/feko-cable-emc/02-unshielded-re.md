---
title: 实战一：无屏蔽电缆辐射发射（RE）建模全流程
description: 基于 Feko MTL 算法，在无限大 PEC 地平面上方建立单芯无屏蔽 U 型线缆，跑通辐射发射（RE）建模、原理图端接与近/远场后处理。
collection:
  profile: wiki
  id: feko-cable-emc
render:
  diagrams: mermaid
date: 2026-05-19 15:11:00
---

没有屏蔽层的电源线或信号线跑高频信号时，本身就相当于一根发射天线，容易导致 **辐射发射（RE）** 超标。

这一章先拿最简单的单芯无屏蔽线练手：线缆当干扰源（Aggressor），用 **MTL（多导体传输线）** 算法算它在理想地平面上方的近场和远场辐射。

## 参数汇总表

工程参数都在下面，照着填或者跑完核对都可以：

| 参数类别 | 设置项 | 设定值 |
| :--- | :--- | :--- |
| **环境与参考地** | 全局模型单位 | 毫米 (`mm`) |
| | 高度变量 | $h = 5\text{ mm}$ |
| | 参考地平面 | $Z = 0$ 处无限大 PEC 地平面 (`Infinite Ground Plane`) |
| **空间路径** | U 型走线（总长 $300\text{ mm}$） | $(0,0,h) \to (100,0,h) \to (100,100,h) \to (0,100,h)$ |
| **材料与截面** | 线芯材料 / 半径 | Copper ($\sigma = 5.8 \times 10^7\text{ S/m}$) / 半径 $r = 2\text{ mm}$ |
| | 包层材料 / 厚度 | Coating ($\varepsilon_r = 3.1$) / 厚度 $0.5\text{ mm}$ |
| **线束与求解** | 耦合模式 / 求解方法 | `Radiating (taking radiation into account)` / `MTL` |
| | 连接器数量 | 两端各 1 个单 Pin 连接器 (`Pin 1`) |
| **电路端接** | 首端 (`Connector 1`) | `Cable Port` 接地 + 电压源 $1\text{ V}$（参考阻抗 $240\ \Omega$） |
| | 末端 (`Connector 2`) | 负载电阻 $R_1 = 360\ \Omega$ 接地 |
| **频率与请求** | 扫频设置 | 线性离散 $30\text{ MHz} \sim 300\text{ MHz}$，共 101 个频点 |
| | 近场请求 (`Near Field`) | 沿线缆所在平面，矩形网格 $20 \times 20$ 采样点 |
| | 远场请求 (`Far Field`) | 地上半球 $\theta \in [-90^\circ, 90^\circ]$、$\phi \in [0^\circ, 180^\circ]$，步长 $5^\circ$ |

## 第一步：几何与材料

### 1. 设单位、变量与地平面

1. 打开 CADFEKO，全局单位切换为 **毫米（`mm`）**。
2. 在 `Construct` 里建变量 **`h = 5`**，后面改离地高度直接改变量就行。
3. 在 $Z = 0$ 处建**理想导体（PEC）无限大地平面**（`Plane/Ground` -> `Perfect electric ground at Z=0`），提供高频回流平面。

### 2. 画线缆路径

Feko 线缆模块不需要建圆柱实体，画折线就行：

1. 切到顶部 **`Cables`** 选项卡，点 **`Cable path`**。
2. 依次填入 4 个点，连成总长 $300\text{ mm}$ 的 U 型线：
   - 拐点 1：`(0, 0, h)`
   - 拐点 2：`(100, 0, h)`
   - 拐点 3：`(100, 100, h)`
   - 拐点 4：`(0, 100, h)`

### 3. 建材料与单导体截面

1. **材料**：
   - `Copper`：导电率 $\sigma = 5.8 \times 10^7\text{ S/m}$（Feko 内置铜实测约 $5.813\times 10^7\text{ S/m}$，直接调用库里的也行）。
   - `Coating`：相对介电常数 $\varepsilon_r = 3.1$。
2. **截面**：点 **`Single conductor`**，线芯半径填 **`2 mm`**、包层厚度填 **`0.5 mm`**，材料分别选 `Copper` 和 `Coating`。

## 第二步：装配线束与原理图

### 4. 配置线束、连接器和实例

1. 新建 **`Cable Harness`**，耦合属性选 **`Radiating (taking radiation into account)`**，求解器选 **`MTL`**。
2. 在 U 型路径首尾分别加 **`Cable Connector 1`** 和 **`Cable Connector 2`**。单导体只需要 **1 个引脚（`Pin 1`）**。
3. 建 **`Cable Instance`**，把路径、截面和两个连接器绑在一起，两边 `Pin 1` 都连上内部铜芯。

![U 型无屏蔽线缆与无限大 PEC 地平面 3D 模型](https://gcore.jsdelivr.net/gh/ClassmateMao/blog-images/img/feko/feko-02-01-u-path-3d.png)

### 5. 连原理图并加激励源

切到 **`Schematic`** 视图：

1. **首端（`Connector 1`）**：加一个 **`Cable Port`** 并**接地**。
2. **末端（`Connector 2`）**：接 **$360\ \Omega$ 负载电阻（`R1`）** 并**接地**。
3. **加电源**：回到 3D 主界面，在 `Sources` 里给首端端口添加 **`Voltage Source`**，幅度 **`1 V`**，参考阻抗 **`240 Ω`**。

```mermaid
flowchart LR
  GND1["PEC 参考地"] --- VS["1 V 电压源<br/>(Zref = 240 Ω)"]
  VS --> P["Cable Port<br/>Connector 1 / Pin 1"]
  P --> W["U 型无屏蔽线缆<br/>(长 300 mm, h = 5 mm)"]
  W --> R["R1 = 360 Ω<br/>Connector 2 / Pin 1"]
  R --- GND2["PEC 参考地"]
  GND2 -. "高频镜像回流路径" .-> GND1
```

{% note color:blue 回流路径说明 "原理图两端都画了接地符号，看着像短路，其实不是。这里接的是第 1 步建的 **PEC 无限大地平面**——信号走 U 型线到 360 Ω 电阻，再通过下方金属地平面镜像回流，刚好形成闭合回路。" %}

![实战一：无屏蔽电缆 RE 原理图（Port1 1V 激励 + 360 Ω 终端）](https://gcore.jsdelivr.net/gh/ClassmateMao/blog-images/img/feko/feko-02-02-re-schematic.png)

## 第三步：加请求与后处理

### 6. 设置扫频与近/远场请求

1. **扫频**：线性离散 **$30\text{ MHz} \sim 300\text{ MHz}$**，共 **101** 个频点。
2. **近场（`Near Field`）**：沿线缆所在平面建矩形网格，采样点 **`20 × 20`**。
3. **远场（`Far Field`）**：下面全是 PEC 地，波穿不过去，只算地上半球：$\theta \in [-90^\circ, 90^\circ]$、$\phi \in [0^\circ, 180^\circ]$，步长 **`5°`**。

### 7. 求解看图

检查模型没问题就保存并运行求解，MTL 算这个模型几秒就出结果。打开 **POSTFEKO**：

- **近场电场**：切到 **$300\text{ MHz}$**，沿线缆能看到明显的橙红高亮区（最大值约 $600\text{ V/m}$），就是行波反射叠加形成的驻波波腹。

![POSTFEKO 300 MHz 近场电场分布云图（XYZ E-Field, V/m）](https://gcore.jsdelivr.net/gh/ClassmateMao/blog-images/img/feko/feko-02-03-re-nearfield-300mhz.png)

- **3D 远场**：切到 `Total Gain [dBi]`，整体是一个比较饱满的半球状波瓣（范围约 $-27.8\sim -21.8\text{ dBi}$）。

![POSTFEKO 300 MHz 3D 远场总增益方向图（Total Gain, dBi）](https://gcore.jsdelivr.net/gh/ClassmateMao/blog-images/img/feko/feko-02-04-re-farfield-3d.png)

## 顺带提一句：高频长线的多波瓣

这里只扫到了 $300\text{ MHz}$，$300\text{ mm}$ 线长还不到一个波长，所以远场波瓣很圆滑。如果你自己试着把频率拉到 **$2.4\text{ GHz}$**、线缆拉长到 **$3\text{ m}$**（$24\lambda$），远场图就会碎成很多细长尖瓣，像个刺猬——这也是高频设备旁边长线缆辐射难压制的原因。

> 下一章把线缆角色反过来，看看外部平面波打过来时终端会感应出多大电压：[实战二：无屏蔽电缆辐射抗扰（RS）与平面波辐照](/wiki/feko-cable-emc/03-unshielded-rs/)
