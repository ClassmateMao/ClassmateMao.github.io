---
title: ANSYS Workbench / Fluent 内存不足崩溃后的工程恢复指南
categories:
  - 软件教程
tags:
  - ANSYS Workbench
  - Fluent
  - 崩溃恢复
  - 仿真踩坑
description: >-
  16 GB 内存跑 160 万网格 Fluent 共轭传热在保存阶段卡死崩溃，记录如何按时间戳排查工程目录、用旧 cas + set + ip
  插值救回温度场，以及通用诊断与防踩坑清单。
render:
  diagrams: mermaid
abbrlink: '5492e281'
date: 2026-11-07 23:15:00
---

前段时间在一台 16 GB 内存的机器上跑 Ansys 2025 R2（Workbench + Fluent）共轭传热算例，网格大概 160 万。液冷工况好不容易算完（电芯最高温度 `355 K`），点击保存结果时内存扛不住，软件直接卡死崩溃。重开 Workbench 再进 Fluent，界面里只剩下初始的 `303 K` 场，看着像是白算了一下午。

当时一边查一边翻工程目录，最后靠残留下来的 **旧 `.cas.h5` + `.set` + 新 `.ip`** 插值，把完整的 `355 K` 温度场和边界设置原样救了回来。下面把这次恢复的实操过程，连同整理好的 Workbench 通用目录排查与防崩溃清单一起记下来，下次遇到卡死、断电或误关直接照着查。

## 一、先搞懂工程目录里哪些文件真正值钱

Workbench 工程是两层结构：外层的 `.wbpj`（XML 格式，可以直接用记事本打开）只记录系统之间怎么连、单元状态是什么，**不存任何仿真结果**；真正的数据全在同名的 `*_files` 目录下。

```text
<工程名>.wbpj                      ← XML，只记系统连接关系
<工程名>_files\
├─ .project_cache                  ← 界面缓存（删了会自动重建）
├─ dp0\                            ← 设计点 0
│  ├─ act.dat                      ← 当前激活单元
│  ├─ designPoint.wbdp             ← 设计点定义
│  ├─ global\
│  │  └─ <系统>.mshdb              ← Workbench 共享网格库（Fluent 不能直接读）
│  ├─ FFF-1\                       ← 系统 1（FFF = Fluent，SYS = Mechanical）
│  │  ├─ DM\      <系统>.agdb      ← DesignModeler 几何
│  │  ├─ MECH\    <系统>.msh       ← 真网格 / 有时回写 case+data
│  │  └─ Fluent\  ...              ← 求解器全部核心文件
│  └─ FFF-2\                       ← 系统 2
├─ progress_files\                 ← 进度、缩略图、report.xml
└─ session_files\                  ← 操作日志 journal*.wbjn
```

### Fluent 常见文件一眼分清

崩溃后经常看到一堆几百 MB 甚至上 GB 的文件，它们的区别如下：

| 扩展名 | 含网格 | 含设置 | 含场数据 | 典型作用与注意点 |
| :--- | :---: | :---: | :---: | :--- |
| `.cas` / `.cas.h5` | 是 | 是 | 否 | 网格 + 材料/边界/源项/求解设置；单独读它能重算但没温度场 |
| `.dat` / `.dat.h5` | 否 | 否 | 是 | **真正的结果场**（温度、速度、压力、湍流等），需配同名 `.cas` |
| `.ip` | 是 | 否 | 是 | 插值文件，不含边界与源项设置；但**同网格下插值几乎无损** |
| `.set` | 否 | 是 | 否 | 纯文本（Lisp 风格，1～2 MB），存了全部设置，方便检索与恢复 |
| `.out` | 否 | 否 | 否 | 监测点迭代历史（如 `report-file-0.out`），用来核对崩溃前数值 |
| `.msh` / `.msh.h5` | 是 | 否 | 否 | Fluent 能直接读的真网格；`.mshdb` 只是 Workbench 内部库 |

{% note color:blue 避坑提示 "目录里经常能看到 `FFF-2-Setup-Output.cas.h5`，它是 Setup 单元输出时自动写的一份案例副本，**通常只有设置没有数据**。哪怕时间戳最新，也不能直接当结果用，要看有没有配对的 `.dat.h5`。" %}

### 文件编号怎么看新旧

Fluent 自动保存或多次写盘时的命名格式如下：

```text
FFF-2-4-00822.dat.h5
 │   │ │   └─ 迭代步号 822（崩溃前算到哪一步）
 │   │ └───── 保存序号 4（第 4 次保存）
 │   └─────── 系统编号 2
 └─────────── 系统类型前缀
```

判断新旧：**先比保存序号，再比迭代步号**，越大越新。`FFF-2-4.cas.h5` 与 `FFF-2-4-00822.dat.h5` 是一套。

> 如果你用的是 **CFX**（`_001.res` 自带网格与场）或 **Mechanical**（`.mechdb` 单文件打包，`.rst` 配 `.db`），文件结构更集中，一般不存在 cas/dat 配对错位的问题。

## 二、崩溃后 30 秒诊断流程

崩溃后**千万别立刻点 Workbench 的“保存项目”**（容易把空的或半截状态覆盖掉好文件），也别急着重跑。先按下面流程判断还剩多少数据：

```mermaid
flowchart LR
  S["崩溃发生"] --> B1["先备份 .set 和 .out"]
  B1 --> D1{"最新 .dat.h5<br/>是否完整?"}
  D1 -->|"是"| R1["场景 A：直接读 cas + dat"]
  D1 -->|"否"| D2{"有最新 .ip ?"}
  D2 -->|"是"| R2["场景 C：旧 cas + set + ip 插值"]
  D2 -->|"否"| D3{"有 .set ?"}
  D3 -->|"是"| R3["场景 D：旧 cas + set 重算"]
  D3 -->|"否"| R4["场景 E：按 .out 记录重建"]
```

### 第 1 步：按修改时间倒序扫目录

把路径换成你自己的系统目录，在 PowerShell 里执行：

```powershell
$sys = 'D:\YourProject\YourProject_files\dp0\FFF-2'

Get-ChildItem $sys -Recurse -File -ErrorAction SilentlyContinue |
  Sort-Object LastWriteTime -Descending |
  Select-Object -First 15 `
    @{n='MB';e={[math]::Round($_.Length/1MB,1)}},
    LastWriteTime,
    @{n='File';e={$_.FullName.Replace($sys,'.')}} |
  Format-Table -AutoSize
```

对照排在最前面的文件就能判断底牌：

- 最新是 `.dat.h5`：写盘完成了，基本 100% 能恢复；
- `.cas.h5` 比 `.dat.h5` 新：写完案例还没写完数据就挂了，设置还在、场丢了；
- 最新是 `.ip`：场写下来了但设置没配齐，走下面的**场景 C**；
- 只有 `.set` 或 `.out`：场数据丢了，至少设置和迭代记录还在。

### 第 2 步：查残留求解进程（一定要看 `StartTime`）

```powershell
Get-Process | Where-Object { $_.ProcessName -match 'fl_mpi|cx25|cfx5|AnsysFWW' } |
  Select-Object ProcessName, Id,
    @{n='MemMB';e={[int]($_.WS/1MB)}},
    StartTime |
  Sort-Object MemMB -Descending | Format-Table -AutoSize
```

{% note color:red 别只看进程在不在 "重开 Fluent 后系统会拉起一组新的 `fl_mpi` / `cx25` 进程，光看进程名会误以为旧求解器还活着。**必须看 `StartTime`**：只有启动时间**早于崩溃时刻**、且内存占用几百 MB 以上的进程，才说明旧数据还留在内存里可以抢救保存。" %}

### 第 3 步：顺手查磁盘剩余空间

```powershell
Get-PSDrive -PSProvider FileSystem |
  Select-Object Name,
    @{n='FreeGB';e={[math]::Round($_.Free/1GB,1)}},
    @{n='UsedGB';e={[math]::Round($_.Used/1GB,1)}}
```

写出 1 GB 级别的 case + data，目标盘至少留 **3～5 GB** 空闲，否则写到一半就会失败。

## 三、六种恢复场景（附本次亲测救回步骤）

### 场景 A：`.cas.h5` + `.dat.h5` 都在

直接进 Fluent：`文件 → 读取 → 案例和数据`，选中 `.cas.h5` 即可。Fluent 会自动读取同目录下同名的 `.dat.h5`（弹窗默认过滤只显示 `*.cas.h5`，看不到 `.dat.h5` 属于正常现象）。

> 如果 `.dat.h5` 和 `.cas.h5` 不在同一个文件夹（比如一个在 `MECH\`、一个在 `Fluent\`），自动带读会失败，改为先读案例、再单独读数据即可。

### 场景 B：只有 `.cas.h5`，没有 `.dat.h5`

网格和设置都在，只是场数据没写下来。如果目录里恰好有更新的 `.ip` 文件，直接跳场景 C；没有的话就只能读入 `.cas.h5` 重新初始化重算。

### 场景 C：旧 `.cas.h5` + `.set` + 新 `.ip`（本次救回方案）

这是保存写到一半内存崩掉时最常见、也最管用的救场路线。**推荐直接在 Fluent 控制台用 TUI 命令操作**（路径用正斜杠加双引号，比点 GUI 稳得多）：

```text
1. 读取旧案例（把网格先载进来，可带旧数据）
   /file/read-case-data "E:/work/MECH/FFF-2.cas.h5"

2. 读入最新设置文件（恢复材料、边界条件、源项与求解参数）
   /file/read-settings "E:/work/Fluent/FFF-2.set"

3. 用插值文件恢复最新流场/温度场
   /file/interpolate/read-data "E:/work/Fluent/FFF-2.ip"

4. 核对关键监测值（如电芯最高温度）是否回到崩溃前数值

5. 立刻另存到 Workbench 工程目录之外
   /file/write-case-data "E:/backup/restored-final.cas.h5"
```

#### 这次实测恢复复盘

当时发生的时间线和用到的文件如下：

1. `14:29` 液冷工况算完（监测 `t-cell-max` = `355 K`）；
2. `14:30` 点保存，`.ip` 写盘成功（`1.25 GB`），写到 `.cas/.dat` 时内存耗尽卡死崩溃；
3. `14:45` 重开 Workbench，Fluent 里只剩 `303 K` 旧场；
4. `15:49` 按上面场景 C 依次读入 4 个文件后，温度场完整回到 `355 K`，最终成功写出 `FFF-2-4.cas.h5`（`497.8 MB`）与 `FFF-2-4-00822.dat.h5`（`530.0 MB`）。

| 用到的文件 | 时间 | 作用 |
| :--- | :--- | :--- |
| `MECH\FFF-2.cas.h5` | 15:25 | 载入同一套网格与旧设置 |
| `MECH\FFF-2.dat.h5` | 15:21 | 旧场（`303 K`，后续被插值覆盖） |
| `Fluent\FFF-2.set` | 15:48 | 恢复修改后的源项、边界与材料设置 |
| `Fluent\FFF-2.ip` | 14:30 | **恢复崩溃前算好的 `355 K` 温度场** |

> 之所以插值后几乎没有精度损失，是因为 `.ip` 和旧 `.cas.h5` 用的是**同一套网格**；但 `.ip` 本身不存边界和源项，所以第 2 步补读 `.set` 不能省。

### 场景 D：只剩 `.set`

读入任意一套网格匹配的旧 `.cas.h5`，执行 `/file/read-settings "xxx.set"` 恢复设置，人工核对一遍源项、边界和能量方程，然后重新初始化分阶段重跑。

### 场景 E：全丢，只剩 `.out`

只能通过 `report-file-*.out` 末行知道崩溃前算到哪一步、指标是多少。新建 Fluent 系统 → 导入 `MECH\*.msh` → 照着记录重设重算。

### 场景 F：连 `.wbpj` 都损坏或丢失

只要 `*_files\dp0\` 里的求解器文件还在，数据就没丢：新建一个空白 Workbench 工程，拖入相同类型的系统（如 `FFF` / `SYS`），对照原来的系统编号把目录整理好，或者直接脱离 Workbench，单开 Fluent 独立读 `.cas.h5` / `.dat.h5` 继续后处理。

## 四、恢复后必做的 3 项校验

别看到云图出来就以为万事大吉，按这三项核对完才算真正救回：

| 校验项 | 怎么查 | 通过标准 |
| :--- | :--- | :--- |
| **网格一致** | `/mesh/check` 或 Mesh Info | 单元数与崩溃前完全一致 |
| **设置完整** | 检查材料、源项、边界、求解模型 | 与 `.set` 文件记录一致 |
| **场数据一致** | 对比关键监测值与 `report-file-*.out` 最后一行 | 相对误差小于 `0.1%` |

## 五、常用 Fluent TUI 读写命令速查

GUI 假死时控制台 TUI 往往还能响应，建议把下面几条存着备用（注意正斜杠与双引号）：

```text
读案例和数据     /file/read-case-data "D:/work/case.cas.h5"
只读案例         /file/read-case "D:/work/case.cas.h5"
只读数据         /file/read-data "D:/work/case.dat.h5"
读设置           /file/read-settings "D:/work/case.set"
写案例和数据     /file/write-case-data "D:/work/case.cas.h5"
写设置           /file/write-settings "D:/work/case.set"
写插值文件       /file/interpolate/write-data "D:/work/case.ip"
读插值文件       /file/interpolate/read-data "D:/work/case.ip"
自动保存间隔     /file/auto-save/data-frequency 50
自动保存路径     /file/auto-save/root-name "D:/backup/auto"
检查网格         /mesh/check
```

## 六、为什么保存容易崩 & 后续防踩坑清单

这次复盘下来，保存大算例最容易翻车的原因主要是：**在 Workbench 托管下直接存回工程目录（动辄 1.5 GB 写入容易抢文件锁卡死）**，再加上 **16 GB 内存跑百万级网格时剩余可用内存见底**。其他常见诱因还包括磁盘空间不足、保存期间误操作 Workbench 界面、杀毒软件实时扫大文件、工程放在 OneDrive 等同步盘里，或者路径含中文/空格。

以后跑大算例建议直接养成下面几个习惯：

- **开自动保存并写到工程外**：设 `/file/auto-save/data-frequency 50`（瞬态按时间步每 10～20 步），保留 3～5 份，路径指向工程目录外的独立盘符。
- **关键节点用 Fluent 自己写盘**：大改边界、源项或算完一个工况后，先用 `/file/write-case-data` 存到工程外，别依赖 Workbench 的“保存项目”。
- **保存前先腾内存**：16 GB 机器跑 150 万以上网格，保存前先把浏览器、文档软件关掉，尽量留出 6 GB 左右余量。
- **把工程目录加进杀毒白名单**，并且用纯英文路径，远离同步盘。
- **顺手备份最小集合**：平时把 `Fluent\*.set` 和 `*.out`（加起来才几 MB）定期拷一份出去；完整归档只要留住 **`.cas.h5` + `.dat.h5` + `.set`** 三个文件，整套工程就能原样还原。

{% note color:red 崩溃后三条禁忌 "1. 不要立刻在 Workbench 点“保存项目”；2. 不要在 `*_files` 目录里手工改名或挪动文件（会破坏 Workbench 索引）；3. 不要用旧版本 Workbench 打开新版本保存的工程。" %}
