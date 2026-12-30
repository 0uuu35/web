# ✨ Notion · Obsidian · Markdown 关系网 · DIY 星图工坊

一套真正打通 **Notion · Obsidian · 标准 Markdown** 三大笔记世界的高颜值交互式关系图谱（Graph View）与迁移工坊：
- **⚡ Notion 同步**：自动读取 Notion 页面、多数据库 **Relation 关联**、页面层级、正文 **@提及**、标签聚类，支持高级 DIY 字段映射（头像/分组/大小权重/关系色）。
- **🟣 Obsidian & 📝 Markdown 支持**：直接拖入或选择整个 Obsidian Vault / `.md` 文件夹（纯浏览器离线可用，本地服务还支持路径直连与一键刷新），完整解析 YAML Frontmatter 关系、`[[双向链接]]`、相对路径链接、`#标签`、`[[幽灵双链]]`与本地头像，并支持 `obsidian://` 一键在 Obsidian 中打开！
- **🚚 Notion ⇄ Obsidian / Markdown 无损迁移**：把任意 Notion 空间、手工 DIY 关系网或模板，一键打包导出为 **Obsidian 仓库 (`.zip`)** 或 **标准 Markdown 文件夹 (`.zip`)**（本地运行还支持抓取 Notion 页面正文块并直接写入本机文件夹！）。
- **🎨 极致 DIY 装扮 + 共享**：8 套氛围皮肤、自定义背景图、6 种节点造型、5 种布局、路径探测器、缩略地图、PNG / 矢量 SVG 导出，支持 **一人部署、所有朋友免费共用** 与 `/embed` 嵌入 Notion。

---

## 📂 用它打开 Obsidian 仓库 / Markdown 文件夹

点击顶部 **`📂 OB / MD`**（或直接把 `.md` 文件 / 整个 Obsidian 仓库拖进画布！）：
1. **方式一 · 浏览器离线直接选文件夹 / 拖拽**：无需启动后端、文件绝不上传服务器，自动解析 `[[双链]]`、YAML Frontmatter 关系属性、`#标签`、未创建的 `[[幽灵双链]]` 与本地图片头像。
2. **方式二 · 本地服务直连文件夹（推荐）**：启动本地服务后，在弹窗里粘贴本机仓库路径（如 `D:\Notes\MyObsidianVault`）点 **「🔄 读取本地文件夹」**，以后改完笔记一键刷新！
3. **Obsidian 联动**：点击任意笔记节点，右侧详情卡会显示文件路径、YAML 属性、**「📄 笔记正文预览」**，以及 **「🟣 在 Obsidian 中打开 ↗」** 按钮一键唤起客户端！

---

## 🚚 一键将 Notion 迁移导出到 Obsidian / 标准 Markdown

在 **`📂 OB / MD` →「🚚 迁移导出到 Obsidian / 标准 Markdown」** 标签页中，支持将当前画布（无论来自 Notion 还是手工 DIY）一键打包：
- **🟣 Obsidian 仓库包 (`.zip`)**：自动生成带 YAML Frontmatter 属性、`[[双向链接]]` 关系网、标签与 `_欢迎页·关系总览.md`（含 MOC 目录 & Mermaid 图）的完整仓库；解压后在 Obsidian 选择「打开本地仓库」立刻点亮原生图谱！
- **📝 标准 Markdown 文件夹 (`.zip`)**：自动生成通用相对路径 `[链接](./...)` 与带 Mermaid 关系图的 `README.md` 总目录，Typora / VS Code / GitHub 通用！
- **✨ 抓取 Notion 正文 & 直接写文件夹**：同步真实 Notion 后勾选「同时抓取 Notion 页面正文块」，可把标题、列表、待办、引用、Callout 与代码块一并转为干净的 Markdown 正文；本地服务模式下还支持填目标路径 **「📁 直接写入本地文件夹」** 免解压！

---

## 🌍 如何让「所有朋友」都能直接打开就用？（强烈推荐！）

只要花 **1 分钟**免费部署到 Vercel，就能得到一个永久网址，发给任何朋友——**她们不用下载代码、不用懂编程，点开网址就有 3 步新手引导，而且每个人都能连自己的 Notion 或拖入自己的 Obsidian 笔记库！**

### 公开共享版部署步骤（一人部署，大家共享）
1. 把整个 `notion-graph` 文件夹上传到 GitHub（可以设为公开或私有仓库）。
2. 打开免费托管平台 [Vercel](https://vercel.com)，用 GitHub 登录 → 点 **Add New Project** → 选择你的仓库。
3. **关键一步**：如果你希望**所有朋友都能各自连自己的 Notion**，部署时**不要**填写 `NOTION_TOKEN` 环境变量，直接点 **Deploy**！
4. 30 秒后你会得到一个网址，例如 `https://notion-constellation.vercel.app`。
5. 把这个网址发给朋友吧！
   - 第一次打开会自动弹出 **3 步互动新手引导**（以后随时点右上角 **`?`** 也能重新看）。
   - 每位朋友的 Notion 密钥都**只存在她自己的浏览器本地**，拖入的 Obsidian / Markdown 笔记也**纯浏览器本地解析**，服务器完全无状态、不保存任何人的密钥和笔记，隐私 100% 安全。
   - 朋友还可以在右上角点 **「⧉ 嵌入」**，把画好的关系网生成「快照链接」继续传给更多朋友！

> 💡 **想给自己做一个专属 `/embed` 嵌入版？**
> 在 Vercel 后台的 Environment Variables 里填上你自己的 `NOTION_TOKEN`，然后把 `https://你的网址.vercel.app/?embed=1&skin=sakura&layout=circle` 用 `/embed` 贴进你的 Notion 页面，就能免密直接展示带专属皮肤的星图啦！

---

## 📱 跨设备指南（Windows / Mac / vivo 折叠屏）

本工具已针对 **Windows · macOS · vivo 折叠屏 / 安卓手机** 全面优化：
- **Windows**：双击 `启动Notion关系网.bat` 一键运行（自动检测 3789 端口是否已启动，避免重复报错；无 Node.js 自动降级打开离线体验版）。
- **Mac（Apple Silicon & Intel）**：双击 `启动Notion关系网.command`（纯 LF 换行 + 预置可执行权限，自动识别 Homebrew / Volta / fnm / nvm 中的 Node.js，并自动检测 3789 端口）。首次打开如遇 macOS 安全提示，**右键 → 打开** 即可放行一次永久生效。
- **vivo 折叠屏 & 手机端（PWA 独立 App 体验）**：
  - **外屏（≤ 600px）**：零溢出双行顶部栏 + 可横向轻滑底部工具栏 + 原生底部抽屉（Bottom Sheet）节点详情与 DIY 工坊。
  - **展开大屏（601px – 960px）**：侧边抽屉留足一半画布，且**折叠/展开屏幕时星图自动平滑居中适应新视野**！
  - **触控长按菜单**：单指长按节点或空白画布约 `0.5s`（带轻震反馈）即可弹出快捷菜单，支持编辑、星轨展开、牵线与导出；双指捏合自由缩放。
  - **添加到桌面变身独立 App**：在 vivo 浏览器 / Chrome 菜单中选择 **「添加到桌面」**（已内置 `manifest.json` 与精致星图图标），即可全屏独立运行，状态栏 `theme-color` 还会随 DIY 皮肤实时同步变色！
  - **三端同步推荐**：按上方 1 分钟免费部署到 **Vercel**，即可在 Windows / Mac / vivo 折叠屏打开同一网址畅享完整三端体验！

---

## 💻 本地一键运行（Windows & Mac）

纯原生零依赖 Node.js，无需 `npm install`：
- **Windows**：双击 `启动Notion关系网.bat`
- **macOS**：双击 `启动Notion关系网.command`（如提示权限不足，在终端执行一次 `chmod +x 启动Notion关系网.command`）
- **纯离线体验**：直接双击 `public/index.html` 即可体验内置 5 套模板、8 套 DIY 皮肤、离线拖入 Obsidian / Markdown 文件夹与 `.zip` 迁移导出！

详细图文新手教程请见：[给朋友的使用说明书.md](./给朋友的使用说明书.md)
