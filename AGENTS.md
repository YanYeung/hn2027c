# AGENTS.md

面向 AI 编码代理的项目工作指南。

## 项目概述

交互式 3D 道具组装指南（React 19 + TypeScript + Vite + Tailwind CSS v4 + three.js）。面向参赛师生，按步骤演示 C 类机器人竞赛道具的 3D 组装过程。

UI 文案一律使用简体中文；代码标识符与注释可用英文，业务术语（道具名、步骤名）用中文。

## 常用命令

```bash
bun install         # 安装依赖（仓库使用 bun.lock）
bun run dev         # 开发服务器 http://localhost:3000（--host=0.0.0.0）
bun run build       # 生产构建 → dist/
bun run lint        # tsc --noEmit 类型检查（提交前必须通过）
```

没有单元测试；`bun run lint` 是唯一的自动校验手段，改动后必须运行。`bun run clean` 会删除 dist/ 与 server.js。

## 架构要点

- **道具注册表**：`src/kits/index.ts` 的 `PROP_KITS` 数组是唯一数据源。首页（HomePage）、顶栏导航（TopBar）、hash 路由（App.tsx 的 `getKitById`）全部由它驱动。新增/下架道具只需改注册表，不要在各 UI 组件里硬编码道具列表。
- **道具定义**：每套道具一个模块（如 `precisionGridKit.ts`），实现 `src/kits/types.ts` 的 `PropKitDefinition`：parts / partGroups / steps / 相机预设 / `buildScene(maxAnisotropy)`。
- **3D 场景**：`AssemblyWorkbench.tsx` 挂载 three.js 场景，通过 `BuiltKitScene.updatePose(PoseUpdateContext)` 驱动每一步的零件位姿；`dispose()` 必须完整释放几何体、材质与纹理。
- **蓝图绘制**：`BlueprintThumbnails.tsx` 按道具 id 包含各道具的 SVG 绘制分支；下架道具后这些分支不会被触发，属正常现象，勿误删。
- **路由**：纯 hash 路由——空或 `#/catalog` 为首页，`#<kitId>` 进入对应工作台。

## 分支模型

- `main`：主站，包含全部道具（精准作业、移动平台、目标搜索、复杂巡检）。
- `client/qisheng`：安徽祺胜客户定制版——`PROP_KITS` 仅注册 precisionGridKit 与 mobilePlatformKit，logo 使用 `QishengLogo.tsx`（安徽祺胜），首页索引栏为 2 列。由独立 Vercel Project 部署到客户域名。
- 客户定制改动只发生在 `client/qisheng`；主站功能在 `main` 开发后手动合并进客户分支。禁止把客户分支的删改合并回 `main`。

## 不要修改的内容

- `vite.config.ts` 中 `copy-unbundled-src-assets` 插件：将 `src/assets` 复制进 dist 以支持根相对路径图片引用，注释已标明 **Do not remove**。
- `vite.config.ts` 中 `DISABLE_HMR` 相关逻辑：供 AI Studio 代理编辑时禁用文件监听，同样标注 **Do not modify**。
- `src/index.css` 的 `@theme` 颜色 token（paper/bench/surface/ink/workshop 等是全站设计系统的基座）。调整视觉请优先使用这些既有 token 类（如 `bg-paper`、`text-workshop`、`border-line`），不要在组件里硬编码十六进制色值。

## 代码约定

- TypeScript 严格度不高（未开启 strict），但新代码请保持完整类型标注，遵循现有风格：函数组件 + 具名导出、`interface XxxProps`、`useCallback` 包裹传给子组件的回调。
- Tailwind v4 CSS-first：主题 token 在 `src/index.css` 的 `@theme` 块定义，无需 tailwind.config。
- 样式为原子类拼接，条件类用模板字符串三元式（参照 HomePage/TopBar 现有写法）。
- 图片资源放 `src/assets/images/`（经打包器处理、可用 import 引入）或 `public/assets/`（按绝对路径引用）。
- 提交信息用简体中文一行式摘要，或遵循仓库现有 conventional commits 风格（`feat(home): ...`）。
