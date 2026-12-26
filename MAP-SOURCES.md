# 三角洲行动地图和载具图标来源

## v1.7.0 十图扩充

新增 74 张正投影与平面示意图。详见[分图数量、路标口径及三维资料版本](STRUCTURES.md)。刀锋和贯穿的浅青色部分是跨层参考，比赛使用前需确认通行条件。

## v1.6.1 透明室内图

新增金字塔 3、天际港 4、余震 9、风暴眼 6、克劳狄斗兽场 12 张透明俯视图，按楼层几何重新绘制。共计 34 张，文件名按楼层 ID 加 `-section.webp`。参见[结构示意、范围限制和来源](STRUCTURES.md)。

## v1.5.0 室内图与事件阶段

[社区室内图](https://github.com/Deng0430/delta-force-tactical-map/tree/a21359f2dbd149905919cc031f4fa8eef68bd052/apps/2d/public/maps)和[阶段配置](https://github.com/Deng0430/delta-force-tactical-map/tree/a21359f2dbd149905919cc031f4fa8eef68bd052/apps/2d/src/config)取自同一修订。许可见 [MIT 声明](assets/COMMUNITY-LICENSE.txt)。室内图以原始 WebP 随包保存，文件名由目录和图名组成。将经纬平面坐标转为横向经度乘 16，纵向纬度乘负 16，绘制在 4096 × 4096 底图上。

| 地图 | 叠加区域 | 张数 |
| --- | --- | --- |
| 攀升 | C 区、D2 区 | 2 |
| 临界点 | A 酒店一楼、B2 海墙底层、C1 监视区、C2 气象研究室、C1–C2 二楼连廊 | 5 |
| 断轨 | B 桥下、C1 底层与二楼及高位走廊、C2 底层通道和上层 | 6 |
| 风暴眼 | D1–D2、C 区车道水路、D1 上层、D2 下层 | 4 |

- 攻防的攀升 D 和烬区 C1 / C2 沿用腾讯阶段记录。事件后的 S5 和 S4 分别采用 ascentPcAttackDefenseData 和 pcOrdinaryAttackDefenseData 中的据点、战区边界和已有基地位置，不沿用事件前的载具刷新。攀升 D2 仅标出资料中已列的进攻基地。
- 天际港攻防从 skyportPcHotfixData 取 S3 和 S4。据点由 C1 / C2 切换为 C3，基地由 6 处变为 4 处。「图层 → 地图装置」可查看共用的 30 个滑索端点和事件后新增的 10 个端点。载具按事件阶段筛选社区对照表。计时提示来自 [12 月 10 日更新](https://store.steampowered.com/news/app/2507950/view/672888073616360133?l=schinese)。
- 胜者为王从已有社区模式表读取对应阶段，独立于普通攻防的载具数据。天际港等记录仍待核实。事件方案切换点位、区域和标绘范围，共用原始地形。尚无可靠的整张事后航拍图。未覆盖的地图和占领模式仅提供手动事件分层。
- 临界点的 C1 监视区和完整连廊只在事件前显示。攀升 D2 室内图联动事件后视图。

## 腾讯地图与图标

腾讯[官方地图工具](https://df.qq.com/cp/a20240729directory/)的全面战场列表中，摩格旧城区为 mgjcq，天际港为 tjg。以下文件都来自该工具的[腾讯 CDN 目录](https://game.gtimg.cn/images/dfm/cp/a20240729directory/)。

## 地图

- 已补齐[风暴眼左上区域底图](https://game.gtimg.cn/images/dfm/cp/a20240729directory/img/map_hdz/4_0_1.jpg)。
- [摩格旧城区数据](https://game.gtimg.cn/images/dfm/cp/a20240729directory/js/lib/map_mgjcq.js)与现有版本一致。
- [天际港数据](https://game.gtimg.cn/images/dfm/cp/a20240729directory/js/lib/map_tjg.js)保存在 `assets/data/map_tjg.js`，SHA256 为 b403c7eb6ba3125f80aa01533081b0f698edf29c5d7f08f78e613ecd8dbfaa05。PC 攻防和占领共用 map_tjg，攻防分三个阶段。
- 天际港底图为 img/map_tjg/4_{x}_{y}.jpg，x 和 y 各从 0 到 15。256 张均为 256×256 JPEG。
- [官方脚本](https://game.gtimg.cn/images/dfm/cp/a20240729directory/js/lib/main.js)根据进攻方基地、防守方基地名称选用 g_jdbsd_r、f_jdbsd_g。天际港占领数据中有两条防守方基地使用 nav_jdbsd_g，渲染时应按官方规则映射到 f_jdbsd_g。

## PC 载具表与数据边界

- **攻防、占领**从腾讯 PC 端地图脚本的 `deploy` 和 `mapArticle` 读取部署与场景刷新，参见[攀升原表](https://game.gtimg.cn/images/dfm/cp/a20240729directory/js/lib/map_pc.js)。按阶段数组分组，排除手游专属记录，去掉完全重复的部署条目。若原表只写触发条件，保留阵营待核。占领按据点、GTI、哈夫克、共用记录区分。堑壕战 C 区未细分的车辆只计一次。
- `battle-tables.js` 参照[腾讯发布的国服版本记录](https://apps.apple.com/cn/app/id1642894547)修正断层、乌姆斯运河、风暴眼、攀升和摩格旧城区等载具调整，以及攻防和胜者为王的部分飞机部署冷却。已知动态位置或坐标更新后未核实的条目不提供固定定位。公告只列变化，未披露的时间和位置仍可能缺失。
- **胜者为王**使用 [Deng0430/delta-force-tactical-map 的配置快照](https://github.com/Deng0430/delta-force-tactical-map/tree/a21359f2dbd149905919cc031f4fa8eef68bd052/apps/2d/src/config)。上游以攻防为底稿并叠加模式差异，不能视为腾讯官方全量配置。以 `winnerTakesAllOfficial.json` 的 PC 配置为基础，采用临界点、风暴眼、攀升、烬区、堑壕战、断轨和天际港的 PC 专项数据。仅保留编辑器所需的据点、区域、部署和刷新记录，坐标换算为 4096 单位画布，见 `assets/data/king-maps.js`。贯穿、刀锋缺资料，乌姆斯运河保留已下架历史配置。天际港为草稿，金字塔为底稿，其他地图也可能存在版本差异。底图复用攻防地形。
- **独立社区对照**见 `assets/data/attack-reference.js`，使用同一快照的 `pcOrdinaryAttackDefenseData`、`brokentrackGameplayData` 和 `skyportPcAttackDefenseData`。覆盖临界点、烬区、风暴眼、堑壕战、断轨、天际港。仅作对照，沿用腾讯地图的阶段和地形。天际港 C3 大事件后清单单独标注。风暴眼低兵力车辆按公告显示 LSV，社区触发值及冷却待核。切换对照会替换清单和场景点位，冷却计时各自独立。
- 两份社区数据均为整理后的静态参考，已附 [MIT 版权与许可声明](assets/COMMUNITY-LICENSE.txt)。数量、条件和冷却请以局内实际部署界面为准。清单空白只表示来源没有列出对应记录。
- **载具缩略图**使用[腾讯地图样式表](https://game.gtimg.cn/images/dfm/cp/a20240729directory/main.css)的 14 张部署原图，文件名以 `deploy_` 开头。型号与小地图符号配对显示。LSV、鱼鹰、CSV-35 运输直升机和 UCB-95/97 攻击艇使用俯视符号，后两者为自绘。原有鱼鹰部署图与其他直升机重复，未用于缩略图。

## 腾讯公开地图的俯视图标

仅使用 [腾讯官方地图](https://df.qq.com/cp/a20240729directory/) 的 15 份全面战场地图脚本和 [地图程序](https://game.gtimg.cn/images/dfm/cp/a20240729directory/js/lib/main.js) 实际采用的图标。下列 11 张原图保存在 `assets/icons`，地址前缀为 https://game.gtimg.cn/images/dfm/cp/a20240729directory/img/dzc_i/ 。PNG 保持原始尺寸、透明度与内容，未作任何修改。

| 原始文件 | 官方点位 | 引用示例 |
| --- | --- | --- |
| q_cfz.png | 冲锋舟 | 攀升 |
| q_fkc.png | LAV_AD 防空车 | 断层 |
| q_hsp.png | 火神炮 | 天际港 |
| q_lqqdxc.png | 两栖全地形车 | 摩格旧城区、天际港 |
| q_lstjp.png | 轮式突击炮 | 攀升、天际港 |
| q_mjz.png | 密集阵 | 克劳狄斗兽场 |
| q_orvtjc.png | 突击车 | 攀升 |
| q_qxtk.png | GTQ-35 轻型坦克 | 摩格旧城区 |
| q_sxzjc.png | 两栖装甲车 | 余震 |
| q_tjzsj.png | 武装直升机 | 乌姆斯运河 |
| q_zczsj.png | 侦查直升机 | 断层 |

原始点位使用腾讯提供的坐标及俯视图标。手动放置的标记在图标下方显示队伍色。标记大小可选 16、24、34 像素。原始点位会随地图缩放调整大小。

## 手动放置的补充图标

- M1A4 主战坦克和 LAV-G1 步战车参考实战录像中带车型名称的驾驶界面重绘。主战坦克保留长炮管、履带和车尾格栅，步战车保留两侧共八个车轮。部署地图中的简化轮廓用于比对。这两枚矢量图并非官方原图。
- F-45A、鱼鹰、ATV、轻型战术车、摩托艇、人员和碉堡使用自绘符号。没有找到能确认型号的官方专属俯视图。
- 补充图标采用 `app.js` 中的矢量路径，面板、画布、拖拽预览和 PNG 导出使用同一轮廓。录像和截图不随项目分发。
