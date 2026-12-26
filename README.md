# DeltaMap · 三角洲行动战术地图

给《三角洲行动》全面战场玩家、指挥和教练用的离线战术板。在同一张图上标路线、查载具、分配小队任务，再把方案发给队友。

**[下载 Windows 版 DeltaMap.exe](https://github.com/onlyxiaohuang/deltamap/releases/latest/download/DeltaMap.exe)**　·　[v1.8.0 发布说明与校验值](https://github.com/onlyxiaohuang/deltamap/releases/tag/v1.8.0)　·　[全部版本](https://github.com/onlyxiaohuang/deltamap/releases)

下载后双击即可启动，无需安装 Node.js。公开版支持离线编辑和文件分享，实时房间由 DeltaMap Pro 提供。

| 地图 | 分层图 | 玩法 | 方案分享 |
| --- | --- | --- | --- |
| 15 张 PC 全面战场地图 | 125 张局部俯视图 | 攻防、占领、胜者为王 | PNG、战术 JSON |

![DeltaMap 在胜者为王模式下显示堑壕战 B1 地堡低层、壕口和补给位置](docs/preview-trench.png)

*堑壕战 B1 地堡低层。点击左侧路标可定位到地图上的同名位置。*

## 20v20 赛前分工

1. **选方案。** 在「战场工具」切换进攻主案、进攻备选、防守主案、防守备选。每张地图、每种玩法分别记住选择，旧标绘留在「通用画板」。换边后「建议」会跟随所选方案的阵营。
2. **复制预案。** 打开「备赛」，把当前地图和玩法的标绘、地名与任务复制到空方案。复制包括各阶段、楼层和事件，任务重置为待命，不覆盖现有方案。
3. **粘贴名单并保存。** 每行一个小队，例如 `A队 小周 老李`。替补、教练单独写一行，例如 `替补 小陈`。名单在整个项目内共用，战术 JSON会包含完整名单。建议只填游戏昵称。
4. **核对后发简报。** 在「小队」填任务，回「备赛」核对重名、超员、缺人和接替安排。选择全队或某个小队，点「复制简报」复制当前范围内未完成的任务。单队简报仅列该队成员和相关任务，口令中手写的内容会原样保留。

路线检查按己方箭头终点与据点的距离估算。单据点采用约 45 米的匹配范围。请确认阶段、敌方颜色与实际口令。载具计时仍需手动开启，隐藏面板时暂停界面刷新，回来后按实际经过时间显示。

## 做一份可复用的进攻方案

以「胜者为王 → 攀升 → B 阶段」为例。

1. **标出分工。** 在公共层从集结点画两条箭头，分别指向 B1、B2。打开「建议」，确认我方阵营。图上有对方路线时指定敌方颜色，再检查两个点是否都有接应。
2. **补室内路线。** 在「楼层」选 B2 汽水分离站下层，标出进点位置。切到上层画另一条路线。勾选「公共标注」可同时看到全队的大方向。
3. **核对载具。** 在「载具」按阵营和阶段筛选。同阶段 B1、B2 共用的清单只算一次。「×」表示数量，「限」表示可部署次数。点冷却秒数可手动计时，再点取消。
4. **发小队口令。** 在「小队」选据点，填写任务、转点口令和接替安排。例如「A 队留守 B1，C 队到位后转 B2」。可复制单条或当前范围的全部口令。
5. **留一份可编辑的备份。** 点「导出 → 导出战术文件」保存全部地图的 JSON。需要发一张图时，调整视野后选「导出当前视图」。

> 导入战术文件会恢复全部地图。导入他人方案、升级或清理缓存前，建议先备份自己的 JSON。配装、靶场记录和版本核对状态单独保存在本机。

## 画图常用操作

| 操作 | 用法 |
| --- | --- |
| 移动画面或标注 | 按 `1` 选手形工具。拖空白处平移，拖标注移动对象。按住空格或中键也能平移 |
| 写字与改字 | 按 `5` 后点地图。按 `Enter` 确认，`Shift + Enter` 换行，双击文字重新编辑 |
| 调整图形 | 拖控制点改形状，按方向键微调，`Ctrl + D` 复制，`Delete` 删除，`Esc` 取消 |
| 标地名、量距离 | 用地名工具圈出区域，或用尺子拖出水平距离。读数不含楼层高差 |
| 对比事件 | 在攀升 D 选择尖塔坍塌前后，或在余震 B 对照震前、震后。点「定位」回到当前区域 |

## 数据怎么读

- **地图与室内图**　[逐图覆盖和来源](https://github.com/onlyxiaohuang/deltamap/blob/v1.8.0/STRUCTURES.md)列出了 125 张局部图。刀锋、贯穿的浅青色轮廓可能叠有其他高度的平面。透明处也可能缺少模型，请在比赛房确认通路。
- **胜者为王**　[地图数据说明](https://github.com/onlyxiaohuang/deltamap/blob/v1.8.0/MAP-SOURCES.md)收录 13 份社区配置，含乌姆斯运河历史资料。贯穿和刀锋缺该模式的独立配置。可以在这两图画方案，但不能据此判断赛事房据点或部署规则。
- **载具与建议**　[载具复核记录](https://github.com/onlyxiaohuang/deltamap/blob/v1.8.0/VEHICLE-REVIEW.md)区分数量、次数、兵力门槛和冷却。建议根据可见标注生成，程序不读取局内票数、敌人或实际刷新状态。
- **改枪与版本**　[改枪台](https://github.com/onlyxiaohuang/deltamap/blob/v1.8.0/ARMORY.md)支持 A/B 配装比较和靶场记录。[版本追踪](https://github.com/onlyxiaohuang/deltamap/blob/v1.8.0/PATCHES.md)可按配装筛选需要复核的变更。面板估算和手动实测分开记录。

## 启动与开发

EXE 内置地图、图标和脚本，首次启动会释放本地资源，后续启动复用已有文件。地图和标绘可离线使用，在线公告需要网络。

要从源码运行当前版本，请下载 [v1.8.0 源码](https://github.com/onlyxiaohuang/deltamap/archive/refs/tags/v1.8.0.zip)，解压后打开 `index.html` 即可使用。版本链接固定到发布标签，方便查找与安装包对应的代码。

<details>
<summary>本地构建与测试</summary>

在 Windows 项目根目录打开 PowerShell。构建脚本使用 .NET Framework 的 C# 编译器。运行自动化测试需要 Node.js，单独构建 EXE 无需 Node.js。

```powershell
node --test (Get-ChildItem -Path tests -Filter '*.test.cjs' | ForEach-Object { $_.FullName })
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\build-exe.ps1
```

输出文件为 `release\DeltaMap.exe`。

`main` 已启用分支保护。请从工作分支发起 PR，解决评审讨论后合并。管理员同样适用。

</details>

[历史更新和详细操作](https://github.com/onlyxiaohuang/deltamap/blob/v1.7.0/README.md) · [提交问题或建议](https://github.com/onlyxiaohuang/deltamap/issues)

JDI 出品，欢迎加入 JDI。反馈时请注明应用版本、地图、玩法和阶段。如果工具对你有帮助，欢迎点亮 Star。
