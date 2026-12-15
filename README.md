# 2027年数字素养提升实践活动 · C类机器人道具组装指南

一个交互式 3D 道具组装指南网站，面向参赛师生：跟着 3D 动画逐步完成 C 类机器人竞赛道具的组装，并配套蓝图预览、切割下料单、接线图等辅助资料。

## 功能一览

- **赛场总览**：立体布局图 / 平面布局图双视图，点击图中标注直接跳转对应道具
- **3D 分步组装**：每套道具按步骤高亮零件、镜头自动聚焦，支持零件爆炸视图
- **辅助资料**：切割下料单、零件剖面图、接线图、发货配件清单（视道具而定）
- **道具清单**：精准作业道具、移动平台道具、目标搜索道具、复杂巡检道具

## 技术栈

- React 19 + TypeScript + Vite
- Tailwind CSS v4（主题 token 定义在 `src/index.css`）
- three.js（3D 场景）+ motion（动画）+ lucide-react（图标）

## 本地开发

需要安装 [Bun](https://bun.sh)（或用 npm/pnpm 替代）。

```bash
bun install      # 安装依赖
bun run dev      # 启动开发服务器，访问 http://localhost:3000
bun run build    # 生产构建，输出到 dist/
bun run preview  # 本地预览生产构建
bun run lint     # TypeScript 类型检查（不产出文件）
```

## 部署

- 托管：GitHub（main 分支），部署：Vercel，生产构建自动触发
- `main` 分支 → 主站（全部道具）
- `client/qisheng` 分支 → 安徽祺胜客户定制版（仅精准作业 + 移动平台道具，祺胜品牌 logo），由独立的 Vercel Project 部署到客户域名

## 目录结构

```
├── index.html              # 入口 HTML（页面标题、SEO meta、字体）
├── public/assets/          # 直接按路径引用的静态资源
├── src/
│   ├── main.tsx            # React 挂载入口
│   ├── App.tsx             # 顶层路由（hash：#/道具id 或空=首页）
│   ├── index.css           # Tailwind v4 主题 token 与全局样式
│   ├── components/         # UI 组件（首页、顶栏、3D 工作台、各类弹窗）
│   ├── kits/               # 道具数据注册表（见下）
│   └── assets/             # 经打包器处理的图片等资源
└── vite.config.ts
```

## 如何新增一套道具

道具由 `src/kits/index.ts` 的 `PROP_KITS` 数组统一驱动，首页与顶栏导航自动跟随：

1. 新建 `src/kits/yourKit.ts`，实现 `PropKitDefinition` 接口（`src/kits/types.ts`）：定义零件、零件分组、组装步骤、相机预设，以及 `buildScene` 构建三維场景
2. 在 `src/kits/index.ts` 中导入并追加到 `PROP_KITS`
3. 在 `src/components/HomePage.tsx` 的 `FIELD_PLACEMENTS` 中补充该道具在赛场布局图上的标注位置
4. 如需蓝图预览 / 切割单 / 接线图等能力，在定义中打开对应 `supportsXxx` 开关，并在 `BlueprintThumbnails.tsx` 等组件中补充绘制分支

完成后刷新首页即可看到新道具卡片与导航入口。
