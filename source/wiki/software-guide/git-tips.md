---
title: Git 常用命令速查
collection:
  profile: wiki
  id: software-guide
---

本文作为软件教程专栏的示范章节，整理日常高频使用的 Git 命令。

## 常用基础操作

```bash
# 查看当前仓库状态
git status

# 暂存并提交更改
git add .
git commit -m "docs: update tutorial"

# 推送到远程仓库
git push origin main
```

## 分支协作流程

```mermaid
flowchart LR
  A[main 主分支] --> B[新建特性分支]
  B --> C[提交修改]
  C --> D[发起 PR / 合并]
  D --> A
```
