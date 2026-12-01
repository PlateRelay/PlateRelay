# @platerelay/web

PlateRelay 面板前端：React 19 + Vite + Tailwind CSS v4 + shadcn/ui + React Router + i18next。界面以 Claude design 画布为准。

## 运行

```bash
pnpm install
pnpm dev:web                         # 在仓库根目录；或 cd apps/web && pnpm dev
VITE_MOCK=1 pnpm --filter @platerelay/web dev   # 不连后端，用按接口契约写的模拟数据
pnpm --filter @platerelay/web test   # 单元测试
pnpm build:web                       # 类型检查 + 生产构建
```

模拟模式下，在地址后面加 `?as=guest|applicant|staff|admin` 切换登录身份（记在本浏览器里）。没有模拟数据的接口照常发给 `apps/server`（`pnpm dev:server`，`/api` 由 Vite 代理）。

## 结构

| 路径 | 内容 |
| --- | --- |
| `src/styles/index.css` | 颜色、圆角、字体变量：shadcn/ui 的语义变量加上状态色、温度色等，全部取自 Tailwind 调色板；`.dark` 为深色 |
| `src/lib/theme.ts` | 跟随系统 / 浅色 / 深色，只记在本浏览器；`index.html` 里有同样的规则在首屏前执行 |
| `src/i18n/` | 中英文文案。`en.ts` 的类型就是 `zh-CN.ts` 的结构，两边的键对不上时类型检查报错 |
| `src/lib/api.ts`、`session.ts` | 按 OpenAPI 生成类型的接口客户端（`@platerelay/shared/api`）、登录状态 |
| `src/mock/` | 开发用的模拟数据，按契约的结构写，只在 `VITE_MOCK=1` 时启用，不进生产构建 |
| `src/shells/` | 两套外壳：申请者页面（手机底栏 / 桌面侧栏）和控制台（`/console`，按需加载）；840px 以上用桌面布局 |
| `src/components/ui/` | 复制进仓库的 shadcn/ui 组件，按画布改了圆角、高度和字重 |
| `src/pages/` | 页面；还没按画布做的路由显示占位页 |

字体（Inter、Noto Sans SC、Maple Mono）本地打包，场馆内网离线也能用；图标用 Lucide，画布里自绘的 3D 打印机图标在 `src/components/icons/`。
