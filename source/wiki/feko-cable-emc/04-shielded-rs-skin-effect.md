---
title: 实战三：屏蔽线束辐射抗扰（RS）与趋肤效应分析
description: 给单芯受试线缆加上实心铜屏蔽层并双端接地，用 Parameter Sweep 宏对比 100 μm、10 μm 和 1 μm 三种厚度的屏蔽效果。
collection:
  profile: wiki
  id: feko-cable-emc
render:
  diagrams: mermaid
date: 2026-05-20 13:58:00
---

对付外部强场辐照，最直接的做法是加金属屏蔽层。不过屏蔽效果并不是“包了金属皮就一定稳”，高频下要看厚度和**趋肤深度** $\delta$ 的比值：

$$
\delta = \sqrt{\frac{1}{\pi f \mu_0 \mu_r \sigma} }
$$

按本例的纯铜参数（$\sigma = 5.8 \times 10^7\text{ S/m}$、$\mu_r \approx 1$）算一下 **$f = 280\text{ MHz}$** 处的趋肤深度：

$$
\delta_{\text{Cu}}(280\text{ MHz}) \approx 3.95\ \mu\text{m}
$$

也就是说，铜皮做到 $100\ \mu\text{m}$ 远大于 $\delta$，场基本透不过去；降到 $10\ \mu\text{m}$（约 $2.5\delta$）开始有渗漏；薄到 $1\ \mu\text{m}$（小于 $\delta$）就基本挡不住了。下面直接在上一章的模型里跑一组扫描对比验证。

## 新增配置表

保留上一章的 `3 V/m` 平面波源和 $30\sim 300\text{ MHz}$ 扫频，新增和修改项如下：

| 配置项 | 设定值 / 映射关系 | 备注 |
| :--- | :--- | :--- |
| **屏蔽层定义方式** | `Solid (Schelkunoff)` 实心屏蔽 | — |
| **屏蔽层材质** | **`Copper`（铜）** | 不要保留默认的 PEC |
| **屏蔽层厚度变量** | `thick`（扫描值：`0.1`, `0.01`, `0.001`） | 单位 `mm`，对应 $100\ \mu\text{m}$、$10\ \mu\text{m}$、$1\ \mu\text{m}$ |
| **线束组合 (`Cable Bundle`)** | 内含 `SingleConductor1` + 外包 `CableShield1` | 内芯是 `Signal 1`，屏蔽层自动为 `Signal 2` |
| **连接器扩展** | `CableConnector1` & `2` 均改为 **2 Pin** | `Pin 1` -> `Signal 1`（内芯）；`Pin 2` -> `Signal 2`（屏蔽层） |
| **原理图接线** | `Pin 1` 保持 $240\ \Omega / 360\ \Omega$ 端接与探头 | **两端 `Pin 2` 必须直接接地** |

## 操作步骤

### 1. 建实心铜屏蔽层

1. `Cables` 选项卡点 **`Cable shield`**。
2. **`Definition method`** 选 **`Solid (Schelkunoff)`**。
3. **`Shield metal`** 改成 **`Copper`**。
4. 建变量 **`thick`**，把厚度 `Thickness` 设为 `thick`（初始填 `0.1`，即 $100\ \mu\text{m}$）。

{% note color:red 材质别选错 "`Shield metal` 默认是 PEC（理想电导体），用 PEC 算表面会 100% 反射，趋肤深度为 0，改多薄结果都一样。务必改成 `Copper`。" %}

### 2. 打包成屏蔽线束（Cable Bundle）

点 **`Cable bundle`**，里面放原来的 `SingleConductor1`，外面套上 `CableShield1`。确认编号：内芯是 **`Signal 1`**，屏蔽层是 **`Signal 2`**。

![单芯屏蔽线束精确比例截面图（Bundle1，Signal 1 铜芯 + Signal 2 实心铜屏蔽层）](https://gcore.jsdelivr.net/gh/ClassmateMao/blog-images/img/feko/feko-04-01-shield-bundle-crosssection.png)

### 3. 连接器改成 2 Pin

1. 分别打开 **`CableConnector1`** 和 **`CableConnector2`**，点 `Add` 扩展成 **2 Pin**。
2. 在 **`Cable instance`** 里确认映射：
   - `Signal 1`（内芯） -> **`Pin 1`**
   - `Signal 2`（屏蔽层） -> **`Pin 2`**

### 4. 原理图双端接地

切到 **`Schematic`**：

1. **`Pin 1`（内芯）** 的 $240\ \Omega$ / $360\ \Omega$ 负载和 `P1`/`P2` 探头位置不变，参考端接回 `Pin 2`。
2. 两端 **`Pin 2`（屏蔽层）直接连线接地**。

{% note color:blue 屏蔽层别浮地 "屏蔽层如果两端悬空不接地，等于多了根寄生接收导体，吸收到的干扰会通过分布电容耦合给内芯，有时甚至比不加屏蔽还糟。" %}

![实战三：单芯屏蔽线束 RS 原理图（2-Pin，两端 Pin 2 屏蔽层直接接地）](https://gcore.jsdelivr.net/gh/ClassmateMao/blog-images/img/feko/feko-04-02-shield-schematic.png)

### 5. 用 Parameter Sweep 宏批量算三种厚度

不用手动改三次跑三次，直接用内置宏：

1. 确认屏蔽厚度已经绑定变量 **`thick`**。
2. 顶部菜单 **`Home`** -> **`Application macro`** -> **`Parameter sweep`**。
3. 选中 `thick`，离散值填 **`0.1, 0.01, 0.001`**（单位 `mm`）。
4. 运行等三组结果算完。

## 看结果：三种厚度对比

打开 POSTFEKO，把三组结果的 **`P1` 电流探头**拖进同一张图：

| 屏蔽厚度 `thick` | 与 $280\text{ MHz}$ 趋肤深度（$\approx 3.95\ \mu\text{m}$）之比 | `P1` 感应电流特征 | 说明 |
| :---: | :---: | :--- | :--- |
| **`100 μm`** (`0.1 mm`) | $\approx 25.3\,\delta$ | 蓝线贴近 0，峰值仅**数 pA** | 厚度远大于趋肤深度，基本挡死 |
| **`10 μm`** (`0.01 mm`) | $\approx 2.53\,\delta$ | 黑虚线在 $280\text{ MHz}$ 处鼓起约 **60 nA** | 开始出现高频渗漏 |
| **`1 μm`** (`0.001 mm`) | $\approx 0.25\,\delta$ | 红线在 $280\text{ MHz}$ 处飙到约 **870 nA** | 厚度小于趋肤深度，屏蔽基本失效 |

![POSTFEKO 三种铜屏蔽厚度（100 / 10 / 1 μm）下 P1 感应电流对比曲线](https://gcore.jsdelivr.net/gh/ClassmateMao/blog-images/img/feko/feko-04-04-skin-effect-curves.png)

实际工程做轻量化线束选型时，就是靠这类参数扫描在重量成本和屏蔽效能之间找平衡。

> 外部干扰看完，下一章看屏蔽层**内部**：同一捆线里两根导线并行走，怎么提 S 参数看串扰，顺便避开官方手册里的一个坑：[实战四：多芯屏蔽线束串扰（Crosstalk）与 S 参数提取](/wiki/feko-cable-emc/05-crosstalk-s-parameters/)
