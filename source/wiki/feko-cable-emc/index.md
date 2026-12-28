---
title: 专栏导读与学习路线
description: Feko 线缆 EMC 仿真系列目录：模型演进对照表、常用建模 5 步流程与适用场景。
collection:
  profile: wiki
  id: feko-cable-emc
render:
  diagrams: mermaid
date: 2026-05-19 15:00:00
---

在航天器舱体、新能源汽车和工业机柜里，长线束几乎是最容易出 EMC 问题的地方：内部高频噪声顺着线缆往外辐射（RE），外部射频场又会把线缆当接收天线感应出干扰电压（RS），同一捆线里还可能互相串扰（Crosstalk）。

这套专栏按由浅入深的顺序，用 **Altair Feko** 从理想无限大地平面上的单芯线一路做到 3D 汽车模型里的屏蔽线束混合仿真。所有算例参数、原理图连接、后处理曲线和实操踩坑点（包括原厂手册里的一处错误）都直接对照真实工程文件整理出来，方便照着复现。

## 学习路线

```mermaid
flowchart LR
  C1["第 1 章<br/>MoM + MTL 原理"] --> C2["第 2 章<br/>无屏蔽 RE"] --> C3["第 3 章<br/>无屏蔽 RS"] --> C4["第 4 章<br/>屏蔽与趋肤"] --> C5["第 5 章<br/>串扰与 S 参数"] --> C6["第 6 章<br/>3D 整车混合"]
```

## 模型演进总览

第 2～6 章用的是**同一套 U 型线束逐级改动**，这样每一步改了什么、现象怎么变，对照着看最直观：

| 章节 | 参考地与线缆结构 | 模式 / 激励（扫频） | 核心关注指标 | 关键避坑点 |
| :--- | :--- | :--- | :--- | :--- |
| [实战一：无屏蔽 RE](/wiki/feko-cable-emc/02-unshielded-re/) | 无限大 PEC 地；单芯无屏蔽 ($h=5\text{ mm}$) | `Radiating` / 1 V 源 ($240\ \Omega$, $30\sim 300\text{ MHz}$) | 近场驻波、3D 远场方向图 | 两端接地通过地平面回流，非短路 |
| [实战二：无屏蔽 RS](/wiki/feko-cable-emc/03-unshielded-rs/) | 无限大 PEC 地；单芯无屏蔽 ($h=5\text{ mm}$) | `Irradiating` / 平面波 ($3/1/0.1\text{ V/m}$) | 终端感应电压与电流 | 删掉原电压源，外部场才是唯一激励 |
| [实战三：屏蔽 RS](/wiki/feko-cable-emc/04-shielded-rs-skin-effect/) | 无限大 PEC 地；单芯 + 实心铜屏蔽层 | `Irradiating` / 平面波 ($3\text{ V/m}$) | 不同厚度下 `P1` 感应电流 | 屏蔽材质禁选 PEC；双端必须接地 |
| [实战四：多芯串扰](/wiki/feko-cable-emc/05-crosstalk-s-parameters/) | 无限大 PEC 地；双芯 + 铜屏蔽 ($h=7\text{ mm}$) | 无源 / `Port 1/2` ($30\sim 300\text{ MHz}$) | $S_{11}$、$S_{22}$、$S_{21}$ 隔离度 | 官方手册第 33 页误加电压源致 $S>0\text{ dB}$ |
| [实战五：整车 EMI](/wiki/feko-cable-emc/06-vehicle-level-emi/) | 3D `car back`；双芯 + 铜屏蔽 ($h=50\text{ mm}$) | `Irradiating` / 车顶天线 ($125\text{ MHz}$ / 宽带) | 畸变远场、腔体谐振尖峰 | 改扫频后必须重新 `Mesh`，防 `ERROR 180` |

## Feko 线束建模 5 步流程

不管后面模型怎么复杂，在 CADFEKO 里建线束基本都是这 5 步：

1. **画路径、定截面**：在 3D 视图里画出一维折线（1D Curve），在 `Cables` 选项卡建好材料和截面。
2. **加连接器（Connector）**：在线束两端放置连接器，按“芯线数 + 屏蔽层数”配齐引脚（Pin）。
3. **绑实例（Instance）**：把路径、截面/线束（Bundle）和首尾引脚一一对应绑起来。
4. **连原理图（Schematic）**：切到原理图视图，接端口、激励源、终端电阻或探头，接好参考地。
5. **加请求并求解**：按需要加近场、远场、探头或 S 参数请求，设好扫频后跑求解，进 POSTFEKO 看图。

{% note color:blue 说明 "全系列基于 **Altair Feko 2022.2**（CADFEKO + POSTFEKO）实测工程整理。正文里的原理图和截面图严格对照工程 `.pre` 文件绘制，结果曲线与 3D 图均直接导出自求解结果；原厂示例手册中的错误已在第 5 章单独标出。" %}

## 适合谁看

- 做线束布局、系统级整改的硬件和 EMC 工程师
- 电磁场、电气相关方向正在做仿真的同学
- 刚打开 Feko `Cables` 模块，想找一套连贯算例跑通流程的人
