---
title: 关于
active_menu: about
comments:
  enabled: true
  title: 交流反馈
---

你好，我是 **ALiang**，一名通信工程方向的在读硕士。

平时大部分时间泡在电磁兼容（EMC）仿真、多物理场热仿真和硬件电路调试里，遇到顺手的需求也会写点脚本、折腾开源小工具。很多报错原因、参数坑点和调试步骤，当时解决完随手记在本地笔记里，过半年再碰上往往还得从头踩一遍——干脆搭了这样一个小站，把整理好的实操记录留下来。

就像侧边栏那句话：**把每一次试错与收获，留给后来的人。**

---

## 平时在做什么

- **电磁与多物理场仿真**：主要涉及线缆与整车级 EMC 仿真（Feko MoM / MTL 混合求解），以及液冷散热与结构热仿真（ANSYS Workbench / Fluent）。第一套成体系的笔记已经整理进 [Feko 线缆 EMC 仿真实战](/wiki/feko-cable-emc/) 专栏。
- **硬件电路与电源系统**：开关电源拓扑设计与闭环仿真、原理图与 PCB 绘制，以及 ESP32 等嵌入式原型制作。
- **工程脚本与逆向折腾**：习惯用代码解决重复劳动或拯救手头的老设备——比如反编译原厂协议，用 Kotlin + Jetpack Compose 给停更多年的老款小蚁 4K 重写了开源控制端 [Yi4KCamera](https://github.com/ClassmateMao/Yi4KCamera)。

## 常用工具链

| 方向 | 常用工具 / 语言 | 主要用途 |
| --- | --- | --- |
| **电磁与热仿真** | Altair Feko、ANSYS Workbench / Fluent | 线缆 RE/RS/串扰、整车混合 EMC、共轭传热 |
| **电路与电源** | LTspice、Simulink、Altium / 立创 EDA | 开关电源闭环仿真、阻抗分析、原理图与 PCB |
| **编程与脚本** | Kotlin、C/C++、Python、MATLAB | Android 工具、嵌入式固件、参数计算与后处理 |
| **建模与记录** | Fusion 360、Obsidian、Hexo | 3D 外壳/配件建模、知识库整理与博客发布 |

## 仿真与代码之外

离开仿真软件和示波器的时候，喜欢去户外徒步、拍点风景，也爱顺手给手头的老运动相机折腾调色 LUT 和外接供电底座。比起只写“标准答案”，我更想在这里记录真实踩过的坑和折腾过程里的小乐趣。

## 站点记录

- **2025**：开始在本地系统整理通信、硬件与仿真笔记，尝试把零散经验写成可复用的教程。
- **2026-05**：完成 Feko 线缆 EMC 仿真全套讲稿与算例复现。
- **2026-11**：整理 ANSYS Workbench 崩溃恢复与热仿真排坑手册。
- **2026-12**：开源小蚁 4K Android 控制端 `Yi4KCamera`，并正式上线这个独立博客。

本站基于 **Hexo + Stellar 2.0.0** 构建，托管于 GitHub Pages，支持 KaTeX 数学公式、Mermaid 流程图、灯箱看图与 Giscus 评论；正文内容默认采用 [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.zh) 协议，转载请注明出处。

## 找到我

- **GitHub**：[@ClassmateMao](https://github.com/ClassmateMao) —— 开源代码、博客源码与折腾项目
- **站内交流**：[留言板](/guestbook/) —— 文章纠错、仿真参数讨论或随便打个招呼
- **抖音**：`小蜡笔新不新`（抖音号：`28332017102`）—— 户外与日常记录

<details>
<summary>点击展开抖音二维码（打开抖音扫一扫）</summary>

![抖音二维码：小蜡笔新不新](/images/douyin-qr.png)

</details>
