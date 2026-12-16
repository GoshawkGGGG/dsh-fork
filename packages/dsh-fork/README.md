# dsh-fork

## 中文 [English](#english)

### 功能

- **分叉会话到指定工作区与预设。** 官方分叉入口（侧栏会话菜单的「分叉」、消息底部的「在新对话中分叉」）会弹出对话框，供你选择目标工作区与 agent 预设；两者默认「跟随源会话」。
- **分叉行为与官方分叉一致。** 分支持有源会话截至所选时点的完整历史，标题自动避开已占用的名称。
- **切换会话的 agent 预设。** 会话顶部提供预设按钮；切换后若历史已用过的工具在新组合下不可用，会明确列出而不是阻断。

禁用或卸载插件后，分叉入口恢复官方原生行为。`/fork-workspace` 命令保留同一能力，可在输入框与脚本中使用。

### 要求

- DSH `>=0.2.2-rc.5 <0.3.0`。
- 对话框与提示文案支持官方全部 8 种语言（zh/en/ja/es/fr/de/ru/pt）。

### 安装

```sh
dsh plugin --profile <profile> add ./packages/dsh-fork
```

或打包后安装 tarball：

```sh
cd packages/dsh-fork && pnpm pack
dsh plugin --profile <profile> add ./dsh-fork-1.0.0.tgz
```

### 从 Git 安装与更新

支持从 Git 仓库直接安装（子目录安装，spec 须钉住完整 commit）：

```sh
dsh plugin --profile <profile> add "github:GoshawkGGGG/dsh-fork#<完整commit>&path:packages/dsh-fork"
```

Git 副本的更新：更新到同一仓库目录的另一个完整 commit。注意 Git 源本身不提供版本列表——"有新版本"的发现依赖插件市场索引（`MarketIndex` format 1，版本条目带安装 spec，可指向 GitHub Release 的 tarball）；从市场安装的插件由市场提示更新，从 Git 安装的副本按上述命令更新到新 commit。

### 贡献指南

仓库：https://github.com/GoshawkGGGG/dsh-fork 。提交代码前请确保本地构建与测试通过：

```sh
pnpm install
pnpm build
pnpm test
```

改动以 Pull Request 提交到 `main`，并说明改动目的与验证方式。报告问题或请求新功能请开 Issue，附上复现步骤与 DSH 版本。

---

## English [中文](#中文)

### What it does

- **Fork a session into a workspace and preset of your choice.** The official
  branch controls — the sidebar row menu and the message-bottom branch button —
  open a dialog where you pick the target workspace and agent preset; both
  default to following the source session.
- **Forking behaves like the official fork.** A branch carries the source
  session's full history up to the chosen point, and its title avoids names
  already in use.
- **Switch a session's agent preset** from the control in the conversation
  header. A switch that drops tools the history already used reports them
  instead of blocking.

Disabling or uninstalling the plugin restores the official fork controls as
they are. The `/fork-workspace` command keeps the same capability reachable
from the composer and scripts.

### Requirements

- DSH `>=0.2.2-rc.5 <0.3.0`.
- All eight official languages are supported for the dialog and messages
  (zh/en/ja/es/fr/de/ru/pt).

### Install

```sh
dsh plugin --profile <profile> add ./packages/dsh-fork
```

Or pack the package and install the tarball:

```sh
cd packages/dsh-fork && pnpm pack
dsh plugin --profile <profile> add ./dsh-fork-1.0.0.tgz
```

### Install and update from Git

Installing straight from the Git repository is supported (subdirectory
install; the spec must pin a full commit):

```sh
dsh plugin --profile <profile> add "github:GoshawkGGGG/dsh-fork#<full-commit>&path:packages/dsh-fork"
```

Updating a Git copy: update to another full commit of the same repository
directory. Note that a Git source itself lists no versions — discovering that
a new version exists goes through a plugin market index (`MarketIndex`
format 1, whose version entries carry an install spec and may point at the
GitHub Release tarball). Plugins installed from a market are told about
updates by the market; a Git copy updates to a new commit with the command
above.

### Contributing

Repository: https://github.com/GoshawkGGGG/dsh-fork . Make sure the local
build and tests pass before submitting:

```sh
pnpm install
pnpm build
pnpm test
```

Open a Pull Request against `main` describing what the change does and how it
was verified. Report problems and request features through Issues, including
reproduction steps and the DSH version.
