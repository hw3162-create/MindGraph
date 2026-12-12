<p align="center"><img src="assets/logo.svg" width="74" alt="MindGraph"></p>
<h1 align="center">MindGraph</h1>
[English](README.md) · [运行报告](docs/TEST_REPORT.md) · [数据恢复](docs/BACKUP_AND_RECOVERY.md) · [路线图](docs/ROADMAP.md)

MindGraph 从个人日记生成可以核对原文的关系图谱。先体验 90 天虚构示例，点击「焦虑」，查看它在哪些日记里与「项目汇报」一起出现。虚线表示同篇出现，实线表示经过确认。连线和频率变化都不能证明因果关系。

![时间演化](assets/timeline.gif)

## 在本机运行

安装 Node.js 22 以上版本，无需安装运行依赖。

```sh
git clone https://github.com/hw3162-create/MindGraph.git
cd MindGraph
npm start
```

打开 [本机应用](http://127.0.0.1:5187/)。固定使用同一浏览器配置与地址。可选 `docker compose up --build` 启动离线版。容器不会自动连接宿主机上的 Ollama。

**更新前先导出备份。** 个人日记、经典示例和 90 天示例分别保存。浏览器默认明文存储，个人空间可启用加密和闲置锁定。无痕空间刷新即丢弃，模型调用和已下载的文件除外。详见[备份、恢复和回滚](docs/BACKUP_AND_RECOVERY.md)。

## 使用步骤

1. 进入「我的空间」，点击写日记。支持 Markdown 标题、粗体和列表预览。可命名并切换多份新日记草稿，编辑已有日记时单独暂存，可跳过每日记录。可批量选择 UTF-8 TXT 和 Markdown，文件名以 YYYY-MM-DD 开头时采用对应日期，否则用表单日期。独占一行的三个短横线表示分篇。
2. 核对情绪、事件、想法、需求、行为、人物、地点、目标等候选节点及关系。手工标签没有原文位置时会注明。每篇最多 6000 字、12 个节点。日记支持收藏、置顶、搜索、日历、修改和删除。
3. 拖动节点固定位置，右键解除，双击进入聚焦视图，Shift 框选。Tab 进入图谱，方向键切换节点，回车或空格打开详情。按 / 搜索，N 写日记，空格播放或暂停。右上角可导出 PNG 和 SVG。
4. 拖动日期滑块，按天、周、月播放。累计从区间开始算起，快照显示当天、最近七天或本月截至所选日。区间对比以各自记录总数为分母。历史关联按当前可见性绘制，无法还原旧版未记录的确认时间。
5. 进入模式洞察，点柱形和日历查看对应原文。超过 91 天的区间按周或更长时段分组，覆盖完整起止日期。重点记忆可调整权重、管理别名和保存自己的反思。日记中的「禁止检索」会清理引用该文的已保存对话和派生记忆。
6. 在 AI 助手中提问「我什么时候提到散步？」。离线模式列出来源与图谱路径。联网服务默认关闭，只有手动保存或收藏才保留对话。点击引用编号对应的记录核实内容。

![日记日历](assets/journal.png)
![模式洞察](assets/insights.png)
![助手与依据](assets/assistant.png)

## 模型与数据

本机 Ollama 使用 `qwen3.5:9b`，可选向量模型 `nomic-embed-text` 需要另行安装并授权。向量只调整已有检索结果的排序，避免单靠相似度引用无关记录。在设置中开启分析。自配兼容接口需要服务器端配置 `MINDGRAPH_CHAT_URL`、`MINDGRAPH_MODEL` 和可选的 `MINDGRAPH_API_KEY`，并在网页中明确同意。外部端点会收到请求内容，请先阅读[数据流说明](PRIVACY.md)。

AI 标签、引用和观察可能有误。这里只帮助自我反思，不提供诊断或紧急救援。

![架构图](assets/architecture.svg)

`npm run models` 用虚构文本验证本地兼容接口及向量检索。`npm test` 运行回归测试，`npm run lint` 检查语法及本地文档链接。参阅[贡献说明](CONTRIBUTING.md)、[评测结果](docs/EVALUATION.md)与 [GPL-3.0-only](LICENSE)。
