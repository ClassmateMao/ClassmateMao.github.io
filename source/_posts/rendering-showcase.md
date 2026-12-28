---
title: 渲染效果与自建图床全面验证
categories:
  - 技术分享
tags:
  - Hexo
  - Stellar
  - KaTeX
  - Mermaid
  - 图床
description: 集中验证自建 GitHub + jsDelivr 图床图片加载与灯箱放大，以及 KaTeX 公式、Mermaid 流程图/时序图、代码高亮、表格、提示块与 Giscus 评论。
cover: https://gcore.jsdelivr.net/gh/ClassmateMao/blog-images/img/demo-banner.png
render:
  diagrams: mermaid
abbrlink: 1233ccea
date: 2026-12-28 19:10:00
---

本文用于在线上环境集中验证 **自建 GitHub 图床** 及博客各类技术写作元素的渲染效果，方便对照检查每一项功能。

## 1. 自建图床图片与灯箱放大

以下图片均托管于自建仓库 `ClassmateMao/blog-images`，通过 `gcore.jsdelivr.net` 加速分发（点击图片可触发灯箱放大预览）：

![博客技术栈横幅图（自建图床）](https://gcore.jsdelivr.net/gh/ClassmateMao/blog-images/img/demo-banner.png)

![博主头像测试图（自建图床）](https://gcore.jsdelivr.net/gh/ClassmateMao/blog-images/img/test-avatar.png)

## 2. KaTeX 数学公式

行内公式示例：质能方程 $E = mc^2$，欧拉恒等式 $e^{i\pi} + 1 = 0$，以及常见变量 $\alpha + \beta = \gamma$。

块级公式示例（平方和、高斯积分与矩阵）：

$$
\sum_{i=1}^{n} i^2 = \frac{n(n+1)(2n+1)}{6}
$$

$$
\int_{-\infty}^{+\infty} e^{-x^2}\,dx = \sqrt{\pi}
$$

$$
A = \begin{pmatrix}
a_{11} & a_{12} \\
a_{21} & a_{22}
\end{pmatrix}
$$

## 3. Mermaid 流程图与时序图

### 流程图（Flowchart）

```mermaid
flowchart LR
  A[截图粘贴 PicGo] --> B[上传至 blog-images]
  B --> C[获取 jsDelivr 链接]
  C --> D[写入 Markdown 文章]
  D --> E[git push 自动部署]
  E --> F[GitHub Pages 上线]
```

### 时序图（Sequence Diagram）

```mermaid
sequenceDiagram
  participant U as 读者浏览器
  participant P as GitHub Pages
  participant C as jsDelivr 图床 CDN
  participant G as Giscus 评论
  U->>P: 访问博客页面
  P-->>U: 返回静态 HTML / CSS / KaTeX / Mermaid
  U->>C: 并行加载文章配图
  C-->>U: 返回加速后的图片
  U->>G: 加载或提交评论
  G-->>U: 同步 Discussions 评论
```

## 4. 代码高亮与一键复制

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

YAML 配置示例（PicGo GitHub 图床）：

```yaml
repo: ClassmateMao/blog-images
branch: main
path: img/
customUrl: https://gcore.jsdelivr.net/gh/ClassmateMao/blog-images
```

Bash / PowerShell 发布命令：

```bash
hexo new "文章标题"
git add .
git commit -m "post: publish new article"
git push
```

## 5. 表格、引用、清单与 Stellar 提示组件

> 这是一段引用块：写软件教程时常用来标注适用版本、前置条件或参考文档来源。

| 验证项目 | 使用方案 | 状态 |
| :--- | :--- | :---: |
| 自建图床 | `ClassmateMao/blog-images` + `gcore.jsdelivr.net` | 已启用 |
| 数学公式 | `@traptitech/markdown-it-katex` + KaTeX CSS | 已启用 |
| 流程图与时序图 | `scripts/mermaid-block.js` + Mermaid v11 | 已启用 |
| 固定短链接 | `hexo-abbrlink`（CRC32 Hex） | 已启用 |
| 自动构建部署 | GitHub Actions（`deploy.yml`） | 已启用 |

- [x] 自建 GitHub 图床与 CDN 加速已验证
- [x] KaTeX 数学公式与 Mermaid 图表已验证
- [x] 代码高亮、表格与 Stellar 提示块已验证

{% note color:blue 提示 "这是 Stellar 内置的 **Note 提示块**，支持 **Markdown** 与 `行内代码`，适合放教程要点。" %}

{% note color:amber 评论测试 "如果你已完成 Giscus App 安装，欢迎直接滑到本文最下方发一条测试评论验证互动功能！" %}
