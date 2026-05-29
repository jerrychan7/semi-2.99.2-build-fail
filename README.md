# Semi 2.99.x SCSS 编译失败最小复现

`@douyinfe/semi-rspack-plugin >= 2.96.1` 在与 **任意 DSM 导出的自定义主题** 配合使用时，
编译 `@douyinfe/semi-foundation/popover/variables.scss` 抛出 `SassError: Undefined variable. $horizontal-rate`。

## 复现步骤

```bash
pnpm install
pnpm build
```

build 输出（关键片段）：

```
ERROR in ./node_modules/.../@douyinfe/semi-ui/lib/es/_base/base.scss
  × Module build failed (from .../@douyinfe/semi-rspack-plugin/lib/loaders/semi-theme-loader.js):
  ╰─▶   × SassError: Undefined variable.
        │    ╷
        │ 25 │ $spacing-tooltip_arrow_adjusted_offset-x: round($horizontal-rate * $width-tooltip_arrow);
        │    │                                                 ^^^^^^^^^^^^^^^^
        │    ╵
        │   .../@douyinfe/semi-foundation/popover/variables.scss 25:49  @import
        │   .../@douyinfe/semi-ui/lib/es/_base/base.scss 50:9            root stylesheet
```

## 验证矩阵

固定 `@douyinfe/semi-ui@2.99.2`、`@douyinfe/semi-rspack-plugin@2.99.2`，只改 theme：

| Theme | 含 `custom.scss` | Build |
|---|---|---|
| `@douyinfe/semi-theme-default`（plugin 默认） | ❌ | ✅ |
| `@semi-bot/semi-theme-trade-pass-growth-platform-test@1.0.18` | ✅ | ❌ |
| `@semi-bot/semi-theme-trade-pass-growth-platform-test@1.0.19`（仅改 README 兼容声明，SCSS 同 1.0.18） | ✅ | ❌ |
| `@semi-bot/semi-theme-2.99.2-build-fail@1.0.0`（DSM 全新导出的默认 theme） | ✅ | ❌ |

固定 theme 为含 `custom.scss` 的自定义主题，只改 `@douyinfe/semi-rspack-plugin`：

| Plugin 版本 | `componentName.js` 中 `popover` 行号 | `tooltip` 行号 | Build |
|---|---|---|---|
| **2.96.0** | 37 | **4** | tooltip 先于 popover | ✅ |
| **2.96.1** | 46 | 68 | popover 先于 tooltip | ❌ |
| **2.97.0** | 同上 | 同上 | 同上 | ❌ |
| **2.98.0** | 同上 | 同上 | 同上 | ❌ |
| **2.99.0** / **2.99.1** / **2.99.2** | 同上 | 同上 | 同上 | ❌ |

## 根因分析

### 1. theme-loader 的两条分支

`@douyinfe/semi-rspack-plugin/lib/loaders/semi-theme-loader.js` 在每次编译含 `semi-base` 标记的 SCSS 时，会判断 theme 包是否提供 `custom.scss`：

```js
// inject 所有 component variables + theme/local.scss + theme/custom.scss
if (enhanced_resolve.sync(this.context, `${theme}/scss/custom.scss`)) {
  const collectAllVariablesPath = [
    ...componentName,                  // ← 数组顺序生成 @import
  ];
  if (componentVariables) collectAllVariablesPath.push(`${theme}/scss/local.scss`);
  collectAllVariablesPath.push(`${theme}/scss/custom.scss`);
  customStr = collectAllVariablesPath.map(p => `@import "~${p}";`).join('\n') + ...;
}
```

- `@douyinfe/semi-theme-default` **不包含** `custom.scss`，loader 走简化路径，不主动 @import 各 component `variables.scss`，因此不触发问题。
- **DSM 生成的所有自定义 theme** 都包含 `custom.scss`（这是 DSM 的标准产物），无一例外走"完整 inject"分支。

### 2. componentName.js 数组顺序

完整 inject 分支按 `componentName.js` 数组顺序 @import 各组件 `variables.scss`：

- `@douyinfe/semi-foundation/popover/variables.scss:25` 引用 `$horizontal-rate`
- 但 `$horizontal-rate` 的定义在 `@douyinfe/semi-foundation/tooltip/variables.scss:1`

`@douyinfe/semi-rspack-plugin` 在 **2.96.0** 中数组顺序：`tooltip` 在 line 4，`popover` 在 line 37（tooltip 先 import）→ 编译通过。

从 **2.96.1** 开始（疑似改为字母序排序），顺序反转：`popover` 在 line 46，`tooltip` 在 line 68（popover 先 import）→ `popover/variables.scss` 引用 `$horizontal-rate` 时该变量尚未定义 → `SassError: Undefined variable`。

### 3. 为何 theme 包改版本不能解决

theme 包含 `variables.scss`，但 DSM 默认导出的 `variables.scss` 不会包含 `$horizontal-rate`（该变量属于 Semi 内置矫正因子，不暴露给 DSM 用户编辑）。即便 theme 升级版本号 / 改写兼容声明，只要 theme 仍含 `custom.scss`，仍走完整 inject 分支，仍受 plugin componentName 顺序约束。

复现矩阵中 trade-pass theme `1.0.18` → `1.0.19` 升级，`scss/` 目录 100% 等价（`diff -r` 验证），仅改 README 与 `package.json` 版本号 —— 编译错误保持不变。

## 修复方向

**首选**：在 `@douyinfe/semi-rspack-plugin/lib/dist/componentName.js` 中把 `@douyinfe/semi-foundation/tooltip/variables.scss` 排在 `@douyinfe/semi-foundation/popover/variables.scss` **之前**（恢复 2.96.0 的顺序），或者保证所有"被引用变量"的 component 排在"引用方"之前。

**或者**：在 `@douyinfe/semi-foundation/popover/variables.scss` 顶部显式 `@import '../tooltip/variables.scss';`，让 SCSS 依赖关系自洽，不依赖外部 @import 顺序。

## 临时 Workaround

在 Semi 修复前，**`@douyinfe/semi-rspack-plugin` 锁定在 `2.96.0`** 即可正常编译。`@douyinfe/semi-ui` / `@douyinfe/semi-icons` / `@douyinfe/semi-icons-lab` / `@douyinfe/semi-foundation` 可以升到 `2.99.x`。

`package.json`:

```json
{
  "dependencies": {
    "@douyinfe/semi-ui": "2.99.2",
    "@douyinfe/semi-icons": "2.99.2",
    "@douyinfe/semi-icons-lab": "2.99.2"
  },
  "devDependencies": {
    "@douyinfe/semi-rspack-plugin": "2.96.0"
  }
}
```

## 复现文件清单

- `package.json` — 当前组合：`semi-ui@2.99.2` + `semi-rspack-plugin@2.99.2` + `@semi-bot/semi-theme-2.99.2-build-fail`
- `rspack.config.mjs` — `SemiRspackPlugin` 配置
- `src/App.tsx` — 引用 `Button` / `Tooltip` / `Popover`（任意组件都会触发，本质是 `base.scss` 全量 import）
- `src/index.tsx` — React 入口
- `index.html` — 页面模板
- `tsconfig.json` — TS 配置
