# dsh-fork（monorepo / monorepo workspace）

## 中文 [English](#english)

本仓库是 dsh-fork 插件的 monorepo。可发布的插件包在 `packages/dsh-fork`（结构与构建说明见 [packages/dsh-fork/README.md](packages/dsh-fork/README.md)）。

- `dsh-fork` — Deepseek harness增强插件:提供DSH会话内Agent预设切换和会话分支切换工作区和Agent预设功能。
- `packages/dsh-fork` — 插件本体：Host 半部（`src/index.ts`，`TypertRemoteService` + `@Remote('fork')`）、浏览器半部（`client.mjs`）、Typert 契约产物。
- `packages/vendor-typert-protocol` — 供生成器分析的 Typert 协议源码副本（运行时仍通过 peer 依赖解析官方包）。

### 构建

```sh
pnpm install
pnpm run build:host        # tsc -b + typert 生成器（lib/typert.host.* 与 lib/typert.remote-client.*）
cd packages/dsh-fork && ../../node_modules/.bin/tsdown --config tsdown.config.mjs   # 浏览器半部 lib/client.js
```

### 测试

```sh
node --test test/                    # 38 个单元测试
node test/cordis-host.smoke.mjs      # 真实 Cordis：Host 激活 + fork RPC + 命令
node test/cordis-client.smoke.mjs    # 真实 Cordis：Client 激活 + $mount + 拦截器
node test/typert-loader.smoke.mjs    # 官方 typert-loader 真实加载路径
```

### 打包

```sh
cd packages/dsh-fork && pnpm pack
```

---

## English [中文](#中文)

This repository is the dsh-fork plugin monorepo. The publishable plugin
package lives in `packages/dsh-fork` (structure and build notes in
[packages/dsh-fork/README.md](packages/dsh-fork/README.md)).

- `dsh-fork` — Deepseek harness enhancement plugin: provides a workspace for Agent preset switching within DSH sessions, as well as session branch switching and Agent preset functions.
- `packages/dsh-fork` — the plugin itself: the Host half (`src/index.ts`,
  `TypertRemoteService` + `@Remote('fork')`), the browser half (`client.mjs`),
  and the generated Typert contract artifacts.
- `packages/vendor-typert-protocol` — a vendored copy of the Typert protocol
  source for the generator to analyze (runtime still resolves the official
  package through peer dependencies).

### Build

```sh
pnpm install
pnpm run build:host        # tsc -b + the typert generator (lib/typert.host.* and lib/typert.remote-client.*)
cd packages/dsh-fork && ../../node_modules/.bin/tsdown --config tsdown.config.mjs   # browser half, lib/client.js
```

### Test

```sh
node --test test/                    # 38 unit tests
node test/cordis-host.smoke.mjs      # real Cordis: Host activation + fork RPC + commands
node test/cordis-client.smoke.mjs    # real Cordis: Client activation + $mount + interceptor
node test/typert-loader.smoke.mjs    # the official typert-loader loading path
```

### Package

```sh
cd packages/dsh-fork && pnpm pack
```
