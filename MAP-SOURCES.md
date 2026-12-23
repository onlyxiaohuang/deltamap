# 三角洲行动地图和载具图标来源

腾讯[官方地图工具](https://df.qq.com/cp/a20240729directory/)的全面战场列表中，摩格旧城区为 mgjcq，天际港为 tjg。以下文件都来自该工具的[腾讯 CDN 目录](https://game.gtimg.cn/images/dfm/cp/a20240729directory/)。

## 地图

- 已补齐[风暴眼左上区域底图](https://game.gtimg.cn/images/dfm/cp/a20240729directory/img/map_hdz/4_0_1.jpg)。
- [摩格旧城区数据](https://game.gtimg.cn/images/dfm/cp/a20240729directory/js/lib/map_mgjcq.js)与现有版本一致。
- [天际港数据](https://game.gtimg.cn/images/dfm/cp/a20240729directory/js/lib/map_tjg.js)保存在 `assets/data/map_tjg.js`，SHA256 为 b403c7eb6ba3125f80aa01533081b0f698edf29c5d7f08f78e613ecd8dbfaa05。PC 攻防和占领共用 map_tjg，攻防分三个阶段。
- 天际港底图为 img/map_tjg/4_{x}_{y}.jpg，x 和 y 各从 0 到 15。256 张均为 256×256 JPEG。
- [官方脚本](https://game.gtimg.cn/images/dfm/cp/a20240729directory/js/lib/main.js)根据进攻方基地、防守方基地名称选用 g_jdbsd_r、f_jdbsd_g。天际港占领数据中有两条防守方基地使用 nav_jdbsd_g，渲染时应按官方规则映射到 f_jdbsd_g。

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
