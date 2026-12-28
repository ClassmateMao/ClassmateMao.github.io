---
title: 实战二：无屏蔽电缆辐射抗扰（RS）与平面波辐照
description: 把上一章的 RE 工程改成 RS 抗扰模型，用平面波源照射线缆，对比 3 V/m、1 V/m 和 0.1 V/m 三种场强下的终端感应电压。
collection:
  profile: wiki
  id: feko-cable-emc
render:
  diagrams: mermaid
date: 2026-05-19 15:15:00
---

反过来看，工业现场或航天器舱内的长无屏蔽电源线也经常是受害者（Victim）：旁边有大功率无线设备或强射频源时，线缆会把空间场当成接收信号耦合进来，在端口上产生高频干扰电压，轻则死机误动作，重则打坏后端电路。

这一章直接在上章工程上改，做 **辐射抗扰（RS）** 仿真。

## 改动对照表

把上一章工程另存为 `irradiation.cfx`，按表逐项改：

| 修改项 | 上一章（RE 模式） | 本章（RS 模式） |
| :--- | :--- | :--- |
| **观测场请求** | Near Field + Far Field | **全部删除** |
| **内部驱动源** | 1 V `Voltage Source`（参考阻抗 $240\ \Omega$） | **删除** |
| **外部激励源** | 无 | **`Plane wave source`**：幅度 $3\text{ V/m}$（对比 $1\text{ V/m}$、$0.1\text{ V/m}$） |
| **平面波入射方向** | — | $\theta = 45^\circ$、$\phi = 180^\circ$ |
| **平面波极化** | — | 右旋椭圆极化 (`Right hand rotating elliptical`)，$\eta = 45^\circ$，椭圆率 $= 1$ |
| **线束耦合模式** | `Radiating` | **`Irradiating`**（外部辐照/接收模式） |
| **首端 (`Connector 1`)** | `Cable Port` + 1 V 源 | 负载电阻 **$R_2 = 240\ \Omega$** 接地 + 串联**电流探头 (`P1`)** |
| **末端 (`Connector 2`)** | 电阻 $R_1 = 360\ \Omega$ 接地 | 电阻 $R_1 = 360\ \Omega$ 接地 + 并联**电压探头 (`P2`)** |
| **扫频范围** | $30\text{ MHz} \sim 300\text{ MHz}$（101 点） | 保持不变 |

## RE 和 RS 电路角色的区别

改模型时最容易忘的一步是删掉原来的电压源。两种模式的激励关系如下：

```mermaid
flowchart LR
  subgraph RE["RE 发射模式 (Aggressor)"]
    direction LR
    V1["1 V 电压源 (主动激励)"] --> L1["无屏蔽线缆"] --> T1["R1 = 360 Ω"]
  end
  subgraph RS["RS 抗扰模式 (Victim)"]
    direction LR
    PW["外部平面波 (唯一激励)"] -. "空间场耦合" .-> L2["无屏蔽线缆"]
    T2["R2 = 240 Ω + 电流探头"] --- L2 --- T3["R1 = 360 Ω + 电压探头"]
  end
```

在 RS 模型里，两端的 $240\ \Omega$ 和 $360\ \Omega$ 电阻代表真实设备接口阻抗，**外部平面波才是唯一激励源**。

## 操作步骤

### 1. 删旧请求、加平面波源

1. 删掉左侧树里的 `Near Field`、`Far Field` 和之前的 `1 V` 电压源。
2. 在 **`Sources`** 添加 **`Plane wave source`**：
   - 幅度 **`3 V/m`**（商用 EMC 抗扰度常见测试等级）。
   - 入射方向：**$\theta = 45^\circ$**、**$\phi = 180^\circ$**。
   - 极化：**`Right hand rotating elliptical`**，极化角 **$\eta = 45^\circ$**，椭圆率 **`1`**。

{% note color:blue 为什么用平面波 "干扰源（雷达、基站、广播天线）离得足够远时，波前到达线缆附近可以近似为平面波，所以远场 RS 仿真一般都直接用 `Plane wave source`。" %}

![无屏蔽线缆与平面波源入射方向示意（3 V/m, θ=45°, φ=180°）](https://gcore.jsdelivr.net/gh/ClassmateMao/blog-images/img/feko/feko-03-01-planewave-setup.png)

### 2. 改线束耦合模式

打开 **`Cable Harness`** 属性，把 **`Cable coupling properties`** 从 `Radiating` 改成 **`Irradiating`**。

### 3. 改原理图并挂探头

切到 **`Schematic`** 视图：

1. 左端 `Connector 1` 换成 **$240\ \Omega$ 电阻（`R2`）** 接地，回路里**串联电流探头 `P1`**。
2. 右端 `Connector 2` 保持 **$360\ \Omega$ 电阻（`R1`）** 接地，两端**并联电压探头 `P2`**。

![实战二：无屏蔽电缆 RS 抗扰原理图（240 Ω + 电流探头 P1, 360 Ω + 电压探头 P2）](https://gcore.jsdelivr.net/gh/ClassmateMao/blog-images/img/feko/feko-03-02-rs-schematic.png)

### 4. 三组场强对比求解

扫频维持 **$30\text{ MHz} \sim 300\text{ MHz}$**，先算 `3 V/m`；再分别把平面波幅度改成 **`1 V/m`** 和 **`0.1 V/m`** 另存各算一次（每个算例 2 秒左右）。

## 看结果

把三次仿真的 `P2` 电压曲线叠在同一张 POSTFEKO 笛卡尔图里：

- 场强翻 3 倍、感应电压也跟着线性翻 3 倍（300 MHz 处 `3 V/m` 约 `27 mV`，`1 V/m` 约 `9 mV`，`0.1 V/m` 约 `0.9 mV`）。
- 在 $30\sim 300\text{ MHz}$ 这段，频率越高线缆越接近工作谐振尺寸，耦合电压一路往上走。

![POSTFEKO 三组平面波场强（3 / 1 / 0.1 V/m）感应电压 P2 对比曲线](https://gcore.jsdelivr.net/gh/ClassmateMao/blog-images/img/feko/feko-03-03-rs-voltage-compare.png)

## 延伸：扫到 GHz 会出现什么

$300\text{ MHz}$ 以下曲线还是单调上升的。如果把频率拉高到 **$2.4\text{ GHz}$** 或换成几米长的工程线束，曲线上会冒出一排尖峰——当 $L \approx n\lambda / 2$ 时行波形成驻波谐振，终端感应电压会被明显放大。

> 既然裸线这么容易拾取干扰，下一步就是加铜屏蔽层，顺便验证一下厚度和趋肤深度的关系：[实战三：屏蔽线束辐射抗扰（RS）与趋肤效应分析](/wiki/feko-cable-emc/04-shielded-rs-skin-effect/)
