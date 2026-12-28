---
title: 渲染效果全面测试：公式、流程图、代码与图片
categories:
  - 技术分享
tags:
  - Hexo
  - Stellar
  - KaTeX
  - Mermaid
description: 用于验证本站 KaTeX 数学公式、Mermaid 流程图与时序图、多语言代码高亮与复制、图片灯箱、表格及 Stellar 标签组件的渲染效果。
render:
  diagrams: mermaid
abbrlink: 1233ccea
date: 2026-12-28 19:00:00
---

本文用于集中测试博客中各类技术写作元素的渲染效果，确认公式、图表、代码、图片与排版组件均正常工作。

## 1. KaTeX 数学公式

行内公式示例：质能方程 $E = mc^2$，欧拉恒等式 $e^{i\pi} + 1 = 0$，以及希腊字母 $\alpha + \beta = \gamma$。

块级公式示例（求和与高斯积分）：

$$
\sum_{i=1}^{n} i^2 = \frac{n(n+1)(2n+1)}{6}
$$

$$
\int_{-\infty}^{+\infty} e^{-x^2}\,dx = \sqrt{\pi}
$$

矩阵示例：

$$
A = \begin{pmatrix}
a_{11} & a_{12} \\
a_{21} & a_{22}
\end{pmatrix}
$$

## 2. Mermaid 流程图与时序图

### 流程图（Flowchart）

```mermaid
flowchart LR
  A[本地编写 Markdown] --> B{预览检查}
  B -->|发现问题| A
  B -->|效果正常| C[git push 到 main]
  C --> D[GitHub Actions 自动构建]
  D --> E[发布到 GitHub Pages]
```

### 时序图（Sequence Diagram）

```mermaid
sequenceDiagram
  participant U as 读者浏览器
  participant P as GitHub Pages
  participant G as Giscus / Discussions
  U->>P: 访问博客文章
  P-->>U: 返回静态 HTML / KaTeX / Mermaid
  U->>G: 加载或提交评论
  G-->>U: 同步展示评论列表
```

## 3. 代码高亮与一键复制

Python 示例：

```python
def fibonacci(n: int) -> list[int]:
    """生成前 n 项斐波那契数列"""
    seq = [0, 1]
    for _ in range(max(0, n - 2)):
        seq.append(seq[-1] + seq[-2])
    return seq[:n]

print(fibonacci(8))
```

PowerShell / Bash 示例：

```bash
# 本地预览与构建常用命令
hexo clean
hexo generate
hexo server
```

## 4. 图片渲染与点击放大（灯箱）

本地站点图片测试（点击可触发 Fancybox 灯箱放大）：

![博主本地头像示例](/images/avatar.png)

## 5. 表格、引用与 Stellar 提示组件

> 这是一段引用块：写软件教程时常用来标注重要前提、版本说明或参考来源。

| 功能模块 | 使用技术 | 状态 |
| :--- | :--- | :---: |
| 数学公式 | `@traptitech/markdown-it-katex` + KaTeX CSS | 已启用 |
| 流程图/时序图 | `scripts/mermaid-block.js` + Mermaid v11 | 已启用 |
| 固定短链接 | `hexo-abbrlink`（CRC32 Hex） | 已启用 |
| 自动部署 | GitHub Actions (`deploy.yml`) | 已启用 |

{% note color:blue 提示 "这是 Stellar 内置的 **Note 提示块**，写软件教程时非常适合用来放注意事项或避坑提醒。" %}

{% note color:amber 注意 "推送代码后约 30 秒，GitHub Actions 会自动重新构建并更新线上站点。" %}
