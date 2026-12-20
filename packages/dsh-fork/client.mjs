import React from 'react';
import ReactDOM from 'react-dom';
import { TYPERT_REMOTE } from 'dsh-fork/remote';
    const h = React.createElement;
    const { useCallback, useEffect, useRef, useState, useSyncExternalStore } = React;

    /**
     * Copy for this plugin's own surfaces. The Host reads its display metadata
     * from the exported locale files; these dictionaries are the browser half.
     * Built-in preset names mirror the Host's display copy, and the
     * `refusal.*` keys localize the Host commands' refusal codes.
     */
    const DICTIONARIES = {
      en: {
        presetButton: 'Agent preset: {name}',
        presetMenu: 'Agent presets',
        emptyPresets: 'This deployment composes no agent preset.',
        defaultBadge: 'New task default',
        working: 'Working…',
        failed: 'The change did not apply.',
        switchWarning: 'Switched. This preset no longer provides: {tools}. Calls already made stay in history, but the model cannot invoke them again.',
        forkDialogTitle: 'Fork session',
        workspaceLabel: 'Workspace',
        presetLabel: 'Agent preset',
        followSourcePreset: 'Inherit from source session',
        followSourceWorkspace: 'Follow source session',
        followSourceWorkspaceName: 'Follow source session ({name})',
        chooseWorkspace: 'Select a workspace…',
        confirmFork: 'Fork',
        cancel: 'Cancel',
        forkFailed: 'The branch could not be created.',
        presetStandardName: 'Standard mode',
        presetStandardDescription: 'Work with code, files, and information. Suitable for most tasks, with search, editing, and terminal tools used as needed.',
        presetPtcName: 'PTC mode',
        presetPtcDescription: 'Includes all Standard mode capabilities. Better suited to tasks that call tools in batches and then filter, organize, deduplicate, count, or summarize the results.',
        presetMinimalName: 'Minimal mode',
        presetMinimalDescription: 'The agent uses a terminal and image reading, with context compaction. Useful for testing and comparing its base behavior.',
        presetCordisName: 'Creator mode',
        presetCordisDescription: 'Customize DSH through conversation. Let the agent write plugins that add features or interfaces; it can also compose tools and prompts to create your own modes.',
        'refusal.fork.no-workspace-id': 'Name the workspace to branch into: /fork-workspace <workspace-id>.',
        'refusal.fork.unknown-workspace': 'Workspace "{detail}" does not exist.',
        'refusal.fork.missing-dir': 'The directory of workspace "{detail}" is not available.',
        'refusal.fork.no-completed-turn': 'This session has no completed turn to branch from.',
        'refusal.fork.bad-seq': '"{detail}" is not an event seq.',
        'refusal.fork.too-many-parts': 'Too many arguments: /fork-workspace <workspace-id> [preset-id] [event-seq].',
        'refusal.fork.read-failed': 'The source session could not be read: {detail}',
        'refusal.fork.event-missing': 'Event {detail} does not exist in this session.',
        'refusal.fork.create-failed': 'The branch could not be created: {detail}',
        'refusal.fork.attach-failed': 'The branch could not join the workspace: {detail}',
        'refusal.preset.empty-input': 'Name the preset to switch to: /agent-preset <preset-id>.',
        'refusal.preset.turn-running': 'This session is running a turn; switch the preset once it finishes.',
        'refusal.preset.busy': 'This session is busy; switch the preset once it finishes.',
        'refusal.preset.resolve-failed': '{detail}',
        'refusal.preset.broken': 'Preset "{name}" cannot run: {reason}',
        'refusal.preset.recompose-failed': 'The preset could not be switched: {detail}',
      },
      zh: {
        presetButton: '智能体预设：{name}',
        presetMenu: '智能体预设',
        emptyPresets: '当前部署没有可用的智能体预设。',
        defaultBadge: '新任务默认',
        working: '处理中…',
        failed: '更改未生效。',
        switchWarning: '已切换。新预设不再提供：{tools}。已发生的调用保留在历史中，但模型后续无法再次调用。',
        forkDialogTitle: '分叉会话',
        workspaceLabel: '工作区',
        presetLabel: '智能体预设',
        followSourcePreset: '跟随源会话',
        followSourceWorkspace: '跟随源会话',
        followSourceWorkspaceName: '跟随源会话（{name}）',
        chooseWorkspace: '选择工作区…',
        confirmFork: '分叉',
        cancel: '取消',
        forkFailed: '创建分支失败。',
        presetStandardName: '标准模式',
        presetStandardDescription: '处理代码、文件和资料，适合大多数任务。Agent 会按需使用检索、编辑和终端等工具。',
        presetPtcName: 'PTC 模式',
        presetPtcDescription: '包含标准模式的所有能力，更适合批量调用工具，并对结果进行筛选、整理、去重、统计或汇总的任务。',
        presetMinimalName: '极简模式',
        presetMinimalDescription: 'Agent 使用终端和图片读取工具，并支持上下文压缩，适合测试和对比其基础表现。',
        presetCordisName: '创造模式',
        presetCordisDescription: '用对话定制 DSH：让 Agent 编写插件，添加新功能或界面；也能组合工具和提示词，创建自己的模式。',
        'refusal.fork.no-workspace-id': '请指定要分支到的工作区：/fork-workspace <工作区ID>。',
        'refusal.fork.unknown-workspace': '工作区“{detail}”不存在。',
        'refusal.fork.missing-dir': '工作区“{detail}”的目录当前不可用。',
        'refusal.fork.no-completed-turn': '本会话还没有已完成的轮次，无法分支。',
        'refusal.fork.bad-seq': '“{detail}”不是有效的事件序号。',
        'refusal.fork.too-many-parts': '参数过多：/fork-workspace <工作区ID> [预设ID] [事件序号]。',
        'refusal.fork.read-failed': '无法读取源会话：{detail}',
        'refusal.fork.event-missing': '本会话中不存在事件 {detail}。',
        'refusal.fork.create-failed': '创建分支失败：{detail}',
        'refusal.fork.attach-failed': '分支无法加入目标工作区：{detail}',
        'refusal.preset.empty-input': '请指定要切换到的预设：/agent-preset <预设ID>。',
        'refusal.preset.turn-running': '本会话正在运行一个轮次；请等它结束后再切换预设。',
        'refusal.preset.busy': '本会话正在处理其他工作；请稍后再切换预设。',
        'refusal.preset.resolve-failed': '{detail}',
        'refusal.preset.broken': '预设“{name}”无法运行：{reason}',
        'refusal.preset.recompose-failed': '切换预设失败：{detail}',
      },
      ja: {
        presetButton: 'エージェントプリセット：{name}',
        presetMenu: 'エージェントプリセット',
        emptyPresets: 'このデプロイにはエージェントプリセットがありません。',
        defaultBadge: '新規タスクのデフォルト',
        working: '処理中…',
        failed: '変更を適用できませんでした。',
        switchWarning: '切り替えました。このプリセットでは次のツールを提供しません：{tools}。過去の呼び出しは履歴に残りますが、モデルはそれらを再度呼び出せません。',
        forkDialogTitle: 'セッションをフォーク',
        workspaceLabel: 'ワークスペース',
        presetLabel: 'エージェントプリセット',
        followSourcePreset: '元のセッションから継承',
        followSourceWorkspace: '元のセッションに従う',
        followSourceWorkspaceName: '元のセッションに従う（{name}）',
        chooseWorkspace: 'ワークスペースを選択…',
        confirmFork: 'フォーク',
        cancel: 'キャンセル',
        forkFailed: 'ブランチを作成できませんでした。',
        'refusal.fork.no-workspace-id': '分岐先のワークスペースを指定してください：/fork-workspace <workspace-id>。',
        'refusal.fork.unknown-workspace': 'ワークスペース「{detail}」は存在しません。',
        'refusal.fork.missing-dir': 'ワークスペース「{detail}」のディレクトリが利用できません。',
        'refusal.fork.no-completed-turn': 'このセッションには分岐元となる完了済みのターンがありません。',
        'refusal.fork.bad-seq': '「{detail}」はイベント seq ではありません。',
        'refusal.fork.too-many-parts': '引数が多すぎます：/fork-workspace <workspace-id> [preset-id] [event-seq]。',
        'refusal.fork.read-failed': '元のセッションを読み取れませんでした：{detail}',
        'refusal.fork.event-missing': 'イベント {detail} はこのセッションに存在しません。',
        'refusal.fork.create-failed': 'ブランチを作成できませんでした：{detail}',
        'refusal.fork.attach-failed': 'ブランチをワークスペースに追加できませんでした：{detail}',
        'refusal.preset.empty-input': '切り替え先のプリセットを指定してください：/agent-preset <preset-id>。',
        'refusal.preset.turn-running': 'このセッションはターンを実行中です。終了してからプリセットを切り替えてください。',
        'refusal.preset.busy': 'このセッションはビジー状態です。終了してからプリセットを切り替えてください。',
        'refusal.preset.resolve-failed': '{detail}',
        'refusal.preset.broken': 'プリセット「{name}」は実行できません：{reason}',
        'refusal.preset.recompose-failed': 'プリセットを切り替えられませんでした：{detail}',
      },
      es: {
        presetButton: 'Preajuste de agente: {name}',
        presetMenu: 'Preajustes de agente',
        emptyPresets: 'Este despliegue no compone ningún preajuste de agente.',
        defaultBadge: 'Predeterminado para nuevas tareas',
        working: 'Procesando…',
        failed: 'El cambio no se aplicó.',
        switchWarning: 'Cambiado. Este preajuste ya no proporciona: {tools}. Las llamadas ya realizadas permanecen en el historial, pero el modelo no puede invocarlas de nuevo.',
        forkDialogTitle: 'Bifurcar sesión',
        workspaceLabel: 'Espacio de trabajo',
        presetLabel: 'Preajuste de agente',
        followSourcePreset: 'Heredar de la sesión de origen',
        followSourceWorkspace: 'Seguir la sesión de origen',
        followSourceWorkspaceName: 'Seguir la sesión de origen ({name})',
        chooseWorkspace: 'Selecciona un espacio de trabajo…',
        confirmFork: 'Bifurcar',
        cancel: 'Cancelar',
        forkFailed: 'No se pudo crear la bifurcación.',
        'refusal.fork.no-workspace-id': 'Nombra el espacio de trabajo de destino: /fork-workspace <workspace-id>.',
        'refusal.fork.unknown-workspace': 'El espacio de trabajo "{detail}" no existe.',
        'refusal.fork.missing-dir': 'El directorio del espacio de trabajo "{detail}" no está disponible.',
        'refusal.fork.no-completed-turn': 'Esta sesión no tiene ningún turno completado desde el que bifurcar.',
        'refusal.fork.bad-seq': '"{detail}" no es un seq de evento.',
        'refusal.fork.too-many-parts': 'Demasiados argumentos: /fork-workspace <workspace-id> [preset-id] [event-seq].',
        'refusal.fork.read-failed': 'No se pudo leer la sesión de origen: {detail}',
        'refusal.fork.event-missing': 'El evento {detail} no existe en esta sesión.',
        'refusal.fork.create-failed': 'No se pudo crear la bifurcación: {detail}',
        'refusal.fork.attach-failed': 'La bifurcación no pudo unirse al espacio de trabajo: {detail}',
        'refusal.preset.empty-input': 'Nombra el preajuste al que cambiar: /agent-preset <preset-id>.',
        'refusal.preset.turn-running': 'Esta sesión está ejecutando un turno; cambia el preajuste cuando termine.',
        'refusal.preset.busy': 'Esta sesión está ocupada; cambia el preajuste cuando termine.',
        'refusal.preset.resolve-failed': '{detail}',
        'refusal.preset.broken': 'El preajuste "{name}" no puede ejecutarse: {reason}',
        'refusal.preset.recompose-failed': 'No se pudo cambiar el preajuste: {detail}',
      },
      fr: {
        presetButton: 'Préréglage d’agent : {name}',
        presetMenu: 'Préréglages d’agent',
        emptyPresets: 'Ce déploiement ne compose aucun préréglage d’agent.',
        defaultBadge: 'Par défaut pour les nouvelles tâches',
        working: 'Traitement…',
        failed: 'La modification n’a pas été appliquée.',
        switchWarning: 'Changement effectué. Ce préréglage ne fournit plus : {tools}. Les appels déjà effectués restent dans l’historique, mais le modèle ne peut plus les invoquer.',
        forkDialogTitle: 'Créer une branche de la session',
        workspaceLabel: 'Espace de travail',
        presetLabel: 'Préréglage d’agent',
        followSourcePreset: 'Hériter de la session source',
        followSourceWorkspace: 'Suivre la session source',
        followSourceWorkspaceName: 'Suivre la session source ({name})',
        chooseWorkspace: 'Sélectionnez un espace de travail…',
        confirmFork: 'Créer une branche',
        cancel: 'Annuler',
        forkFailed: 'La branche n’a pas pu être créée.',
        'refusal.fork.no-workspace-id': 'Nommez l’espace de travail de destination : /fork-workspace <workspace-id>.',
        'refusal.fork.unknown-workspace': 'L’espace de travail « {detail} » n’existe pas.',
        'refusal.fork.missing-dir': 'Le répertoire de l’espace de travail « {detail} » n’est pas disponible.',
        'refusal.fork.no-completed-turn': 'Cette session n’a aucun tour terminé à partir duquel créer une branche.',
        'refusal.fork.bad-seq': '« {detail} » n’est pas un seq d’événement.',
        'refusal.fork.too-many-parts': 'Trop d’arguments : /fork-workspace <workspace-id> [preset-id] [event-seq].',
        'refusal.fork.read-failed': 'Impossible de lire la session source : {detail}',
        'refusal.fork.event-missing': 'L’événement {detail} n’existe pas dans cette session.',
        'refusal.fork.create-failed': 'La branche n’a pas pu être créée : {detail}',
        'refusal.fork.attach-failed': 'La branche n’a pas pu rejoindre l’espace de travail : {detail}',
        'refusal.preset.empty-input': 'Nommez le préréglage à utiliser : /agent-preset <preset-id>.',
        'refusal.preset.turn-running': 'Cette session exécute un tour ; changez de préréglage une fois terminé.',
        'refusal.preset.busy': 'Cette session est occupée ; changez de préréglage une fois terminé.',
        'refusal.preset.resolve-failed': '{detail}',
        'refusal.preset.broken': 'Le préréglage « {name} » ne peut pas s’exécuter : {reason}',
        'refusal.preset.recompose-failed': 'Le préréglage n’a pas pu être changé : {detail}',
      },
      de: {
        presetButton: 'Agent-Voreinstellung: {name}',
        presetMenu: 'Agent-Voreinstellungen',
        emptyPresets: 'Diese Bereitstellung stellt keine Agent-Voreinstellung bereit.',
        defaultBadge: 'Standard für neue Aufgaben',
        working: 'Wird verarbeitet…',
        failed: 'Die Änderung wurde nicht angewendet.',
        switchWarning: 'Gewechselt. Diese Voreinstellung stellt nicht mehr bereit: {tools}. Bereits erfolgte Aufrufe bleiben im Verlauf, aber das Modell kann sie nicht erneut aufrufen.',
        forkDialogTitle: 'Sitzung abzweigen',
        workspaceLabel: 'Arbeitsbereich',
        presetLabel: 'Agent-Voreinstellung',
        followSourcePreset: 'Von der Quellsitzung erben',
        followSourceWorkspace: 'Quellsitzung folgen',
        followSourceWorkspaceName: 'Quellsitzung folgen ({name})',
        chooseWorkspace: 'Arbeitsbereich auswählen…',
        confirmFork: 'Abzweigen',
        cancel: 'Abbrechen',
        forkFailed: 'Der Zweig konnte nicht erstellt werden.',
        'refusal.fork.no-workspace-id': 'Nennen Sie den Ziel-Arbeitsbereich: /fork-workspace <workspace-id>.',
        'refusal.fork.unknown-workspace': 'Der Arbeitsbereich „{detail}“ existiert nicht.',
        'refusal.fork.missing-dir': 'Das Verzeichnis des Arbeitsbereichs „{detail}“ ist nicht verfügbar.',
        'refusal.fork.no-completed-turn': 'Diese Sitzung hat keinen abgeschlossenen Durchlauf, von dem abgezweigt werden kann.',
        'refusal.fork.bad-seq': '„{detail}“ ist keine Ereignis-seq.',
        'refusal.fork.too-many-parts': 'Zu viele Argumente: /fork-workspace <workspace-id> [preset-id] [event-seq].',
        'refusal.fork.read-failed': 'Die Quellsitzung konnte nicht gelesen werden: {detail}',
        'refusal.fork.event-missing': 'Ereignis {detail} existiert in dieser Sitzung nicht.',
        'refusal.fork.create-failed': 'Der Zweig konnte nicht erstellt werden: {detail}',
        'refusal.fork.attach-failed': 'Der Zweig konnte dem Arbeitsbereich nicht beitreten: {detail}',
        'refusal.preset.empty-input': 'Nennen Sie die Voreinstellung, zu der gewechselt werden soll: /agent-preset <preset-id>.',
        'refusal.preset.turn-running': 'Diese Sitzung führt einen Durchlauf aus; wechseln Sie die Voreinstellung nach Abschluss.',
        'refusal.preset.busy': 'Diese Sitzung ist beschäftigt; wechseln Sie die Voreinstellung nach Abschluss.',
        'refusal.preset.resolve-failed': '{detail}',
        'refusal.preset.broken': 'Die Voreinstellung „{name}“ kann nicht ausgeführt werden: {reason}',
        'refusal.preset.recompose-failed': 'Die Voreinstellung konnte nicht gewechselt werden: {detail}',
      },
      ru: {
        presetButton: 'Предустановка агента: {name}',
        presetMenu: 'Предустановки агента',
        emptyPresets: 'В этом развёртывании нет предустановок агента.',
        defaultBadge: 'По умолчанию для новых задач',
        working: 'Обработка…',
        failed: 'Изменение не применено.',
        switchWarning: 'Переключено. Эта предустановка больше не предоставляет: {tools}. Уже выполненные вызовы остаются в истории, но модель не может вызвать их снова.',
        forkDialogTitle: 'Создать ответвление сеанса',
        workspaceLabel: 'Рабочая область',
        presetLabel: 'Предустановка агента',
        followSourcePreset: 'Наследовать от исходного сеанса',
        followSourceWorkspace: 'Следовать исходному сеансу',
        followSourceWorkspaceName: 'Следовать исходному сеансу ({name})',
        chooseWorkspace: 'Выберите рабочую область…',
        confirmFork: 'Создать ответвление',
        cancel: 'Отмена',
        forkFailed: 'Не удалось создать ответвление.',
        'refusal.fork.no-workspace-id': 'Укажите рабочую область для ответвления: /fork-workspace <workspace-id>.',
        'refusal.fork.unknown-workspace': 'Рабочая область «{detail}» не существует.',
        'refusal.fork.missing-dir': 'Каталог рабочей области «{detail}» недоступен.',
        'refusal.fork.no-completed-turn': 'В этом сеансе нет завершённого хода для ответвления.',
        'refusal.fork.bad-seq': '«{detail}» не является seq события.',
        'refusal.fork.too-many-parts': 'Слишком много аргументов: /fork-workspace <workspace-id> [preset-id] [event-seq].',
        'refusal.fork.read-failed': 'Не удалось прочитать исходный сеанс: {detail}',
        'refusal.fork.event-missing': 'Событие {detail} не существует в этом сеансе.',
        'refusal.fork.create-failed': 'Не удалось создать ответвление: {detail}',
        'refusal.fork.attach-failed': 'Ответвление не смогло присоединиться к рабочей области: {detail}',
        'refusal.preset.empty-input': 'Укажите предустановку для переключения: /agent-preset <preset-id>.',
        'refusal.preset.turn-running': 'Этот сеанс выполняет ход; переключите предустановку после завершения.',
        'refusal.preset.busy': 'Этот сеанс занят; переключите предустановку после завершения.',
        'refusal.preset.resolve-failed': '{detail}',
        'refusal.preset.broken': 'Предустановка «{name}» не может выполняться: {reason}',
        'refusal.preset.recompose-failed': 'Не удалось переключить предустановку: {detail}',
      },
      pt: {
        presetButton: 'Predefinição de agente: {name}',
        presetMenu: 'Predefinições de agente',
        emptyPresets: 'Esta implantação não compõe nenhuma predefinição de agente.',
        defaultBadge: 'Padrão para novas tarefas',
        working: 'Processando…',
        failed: 'A alteração não foi aplicada.',
        switchWarning: 'Alterado. Esta predefinição não fornece mais: {tools}. As chamadas já feitas permanecem no histórico, mas o modelo não pode invocá-las novamente.',
        forkDialogTitle: 'Bifurcar sessão',
        workspaceLabel: 'Área de trabalho',
        presetLabel: 'Predefinição de agente',
        followSourcePreset: 'Herdar da sessão de origem',
        followSourceWorkspace: 'Seguir a sessão de origem',
        followSourceWorkspaceName: 'Seguir a sessão de origem ({name})',
        chooseWorkspace: 'Selecione uma área de trabalho…',
        confirmFork: 'Bifurcar',
        cancel: 'Cancelar',
        forkFailed: 'Não foi possível criar a bifurcação.',
        'refusal.fork.no-workspace-id': 'Nomeie a área de trabalho de destino: /fork-workspace <workspace-id>.',
        'refusal.fork.unknown-workspace': 'A área de trabalho "{detail}" não existe.',
        'refusal.fork.missing-dir': 'O diretório da área de trabalho "{detail}" não está disponível.',
        'refusal.fork.no-completed-turn': 'Esta sessão não tem nenhum turno concluído a partir do qual bifurcar.',
        'refusal.fork.bad-seq': '"{detail}" não é um seq de evento.',
        'refusal.fork.too-many-parts': 'Demasiados argumentos: /fork-workspace <workspace-id> [preset-id] [event-seq].',
        'refusal.fork.read-failed': 'Não foi possível ler a sessão de origem: {detail}',
        'refusal.fork.event-missing': 'O evento {detail} não existe nesta sessão.',
        'refusal.fork.create-failed': 'Não foi possível criar a bifurcação: {detail}',
        'refusal.fork.attach-failed': 'A bifurcação não pôde juntar-se à área de trabalho: {detail}',
        'refusal.preset.empty-input': 'Nomeie a predefinição para a qual mudar: /agent-preset <preset-id>.',
        'refusal.preset.turn-running': 'Esta sessão está a executar um turno; mude a predefinição quando terminar.',
        'refusal.preset.busy': 'Esta sessão está ocupada; mude a predefinição quando terminar.',
        'refusal.preset.resolve-failed': '{detail}',
        'refusal.preset.broken': 'A predefinição "{name}" não pode ser executada: {reason}',
        'refusal.preset.recompose-failed': 'Não foi possível mudar a predefinição: {detail}',
      },
    };

    /** Marker the Host commands put on refusal texts so the client can localize them. */
    const REFUSAL_MARKER = '@dsh-fork:';
    /** Refusal codes whose detail carries a second `|`-separated parameter. */
    const TWO_PARAM_REFUSALS = new Set(['preset.broken']);
    /** Prefix of the preset-switch success text; the Host pins this phrasing. */
    const SWITCHED_PREFIX = 'Switched the agent preset to ';
    /** Shipped preset ids whose display copy the dictionaries carry. */
    const BUILT_IN_PRESET_IDS = new Set(['standard', 'ptc', 'minimal', 'cordis']);

    /**
     * Localize one Host refusal. Unknown codes degrade to the raw detail, so a
     * DSH-internal message still reaches the user verbatim.
     */
    function translateRefusal(text, t) {
      if (typeof text !== 'string' || !text.startsWith(REFUSAL_MARKER)) return text;
      const body = text.slice(REFUSAL_MARKER.length);
      const separator = body.indexOf('|');
      const code = separator === -1 ? body : body.slice(0, separator);
      const rest = separator === -1 ? '' : body.slice(separator + 1);
      const key = `refusal.${code}`;
      const template = t(key);
      if (template === key) return rest === '' ? code : rest;
      if (TWO_PARAM_REFUSALS.has(code)) {
        const split = rest.indexOf('|');
        const first = split === -1 ? rest : rest.slice(0, split);
        const second = split === -1 ? '' : rest.slice(split + 1);
        return template.replace('{name}', first).replace('{reason}', second);
      }
      return template.replace(/\{detail\}/g, rest);
    }

    /** Read a thrown or failed value as one line of text, or null without one. */
    function failureText(error) {
      if (error === undefined || error === null) return null;
      if (typeof error === 'string') return error;
      if (typeof error.message === 'string' && error.message !== '') return error.message;
      return String(error);
    }

    const STYLE_TEXT = `
.dshFork-button{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:2px;height:28px;min-width:28px;padding:0 5px;border:1px solid transparent;border-radius:var(--dsw-radius-sm);background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;font:inherit;line-height:1}
.dshFork-button:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
.dshFork-button:disabled{opacity:.55;cursor:default}
.dshFork-icon{display:inline-flex}
.dshFork-menu{position:fixed;z-index:1100;min-width:220px;max-width:340px;padding:4px;border-radius:var(--dsw-radius-sm);background:var(--dsw-menu-surface-fill);-webkit-backdrop-filter:var(--dsw-menu-backdrop-filter);backdrop-filter:var(--dsw-menu-backdrop-filter);--dsw-elevation-stroke-color:var(--dsw-alias-border-l1);box-shadow:var(--dsw-elevation-prominent);color:var(--dsw-alias-label-primary);font-size:13px}
.dshFork-menuList{max-height:min(320px,calc(100dvh - 96px));overflow-y:auto}
.dshFork-heading{display:block;padding:6px 8px 4px;color:var(--dsw-alias-label-secondary);font-size:11px;text-transform:uppercase;letter-spacing:.04em}
.dshFork-item{box-sizing:border-box;display:flex;flex-direction:column;align-items:flex-start;gap:2px;width:100%;padding:6px 8px;border:0;border-radius:var(--dsw-radius-xs);background:transparent;color:inherit;text-align:left;font:inherit;cursor:pointer}
.dshFork-item:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover)}
.dshFork-item[aria-checked="true"]{background:var(--dsw-alias-interactive-bg-active)}
.dshFork-item:disabled{opacity:.55;cursor:default}
.dshFork-itemName{display:flex;align-items:center;gap:6px;font-weight:500}
.dshFork-itemBadge{color:var(--dsw-alias-label-secondary);font-size:11px;font-weight:400}
.dshFork-itemDescription{color:var(--dsw-alias-label-secondary);font-size:12px;overflow-wrap:anywhere}
.dshFork-empty{padding:8px;color:var(--dsw-alias-label-secondary)}
.dshFork-error{padding:8px;color:var(--dsw-alias-state-error-primary);overflow-wrap:anywhere}
.dshFork-menuItem{display:block;width:100%;padding:6px 12px;border:0;background:transparent;color:inherit;text-align:left;font:inherit;cursor:pointer}
.dshFork-menuItem:hover{background:var(--dsw-alias-interactive-bg-hover)}
.dshFork-overlay{position:fixed;inset:0;z-index:1200;display:flex;align-items:center;justify-content:center;background:var(--dsw-alias-bg-mask-1);-webkit-backdrop-filter:var(--dsw-mask-blur);backdrop-filter:var(--dsw-mask-blur)}
.dshFork-dialog{box-sizing:border-box;display:flex;flex-direction:column;gap:12px;width:min(420px,calc(100vw - 48px));padding:20px;border-radius:var(--dsw-radius-panel,var(--dsw-radius-md));background:var(--dsw-alias-bg-layer-2);--dsw-elevation-stroke-color:var(--dsw-alias-border-l1);box-shadow:var(--dsw-elevation-prominent);color:var(--dsw-alias-label-primary)}
.dshFork-dialogTitle{margin:0;font-size:16px;font-weight:600}
.dshFork-field{display:flex;flex-direction:column;gap:4px;font-size:13px}
.dshFork-fieldLabel{color:var(--dsw-alias-label-secondary);font-size:12px}
.dshFork-select{box-sizing:border-box;width:100%;padding:6px 12px;border:.5px solid var(--dsw-alias-border-l4,var(--dsw-alias-border-l1));border-radius:var(--dsw-radius-md,var(--dsw-radius-xs));background:var(--dsw-alias-bg-layer-3);color:var(--dsw-alias-label-primary);font:inherit}
.dshFork-dialogActions{display:flex;justify-content:flex-end;gap:8px;margin-top:4px}
.dshFork-action{padding:6px 14px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-xs);background:transparent;color:inherit;font:inherit;cursor:pointer}
.dshFork-action:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover)}
.dshFork-action:disabled{opacity:.55;cursor:default}
.dshFork-actionPrimary{background:var(--dsw-alias-interactive-bg-active);color:var(--dsw-alias-label-primary)}
`;

    /** The Host's own header glyphs, copied verbatim from the shipped icon table. */
    const AGENT_PRESET_ICON_INNER = '<path d="M6.51867 12.3282C7.29816 12.6011 8.16475 12.6514 9.02269 12.4216C9.57879 12.2726 10.0784 12.0185 10.5087 11.6888C10.7819 12.0555 11.1606 12.3304 11.5913 12.4805C10.9688 13.029 10.2149 13.4478 9.35911 13.6771C8.13946 14.0038 6.90632 13.8971 5.82126 13.4533C6.15821 13.1562 6.4021 12.7652 6.51867 12.3282ZM9.17629 2.89409C11.1101 3.34433 12.739 4.81872 13.2889 6.87043C13.4219 7.3665 13.4811 7.8649 13.4774 8.35466C13.0924 8.13213 12.6422 8.01837 12.1741 8.05276L12.1711 8.05257C12.1539 7.77199 12.109 7.48889 12.0334 7.20684C11.6363 5.72533 10.5048 4.6372 9.13549 4.22844C9.25559 3.87667 9.29214 3.49087 9.22309 3.09892C9.2108 3.02922 9.19451 2.96108 9.17629 2.89409ZM4.7311 3.89107L4.78302 4.11879C4.87648 4.4488 5.04146 4.74263 5.25579 4.98896C3.98078 6.01355 3.35848 7.72904 3.8089 9.41059C3.81828 9.44559 3.82866 9.48025 3.83885 9.51479C3.38217 9.61268 2.98548 9.84137 2.68107 10.1556C2.63414 10.022 2.5897 9.88632 2.55244 9.74726C1.93301 7.43489 2.86717 5.07173 4.71504 3.76697L4.7311 3.89107Z" fill="currentColor"></path><path d="M7.99136 5.28105C8.87501 5.28105 9.59136 4.56471 9.59136 3.68105C9.59136 2.7974 8.87501 2.08105 7.99136 2.08105C7.1077 2.08105 6.39136 2.7974 6.39136 3.68105C6.39136 4.56471 7.1077 5.28105 7.99136 5.28105Z" stroke="currentColor"></path><path d="M3.94009 12.9417C4.82374 12.9417 5.54009 12.2254 5.54009 11.3417C5.54009 10.458 4.82374 9.7417 3.94009 9.7417C3.05643 9.7417 2.34009 10.458 2.34009 11.3417C2.34009 12.2254 3.05643 12.9417 3.94009 12.9417Z" stroke="currentColor"></path><path d="M12.0851 12.9417C12.9688 12.9417 13.6851 12.2254 13.6851 11.3417C13.6851 10.458 12.9688 9.7417 12.0851 9.7417C11.2015 9.7417 10.4851 10.458 10.4851 11.3417C10.4851 12.2254 11.2015 12.9417 12.0851 12.9417Z" stroke="currentColor"></path>';

    /** One copied host glyph. */
    function HostIcon({ inner, size }) {
      return h('span', { className: 'dshFork-icon', 'aria-hidden': true },
        h('svg', {
          xmlns: 'http://www.w3.org/2000/svg', viewBox: '0 0 16 16',
          width: size, height: size, fill: 'none', strokeWidth: 1,
          dangerouslySetInnerHTML: { __html: inner },
        }));
    }

    /** The disclosure chevron shown beside a control that opens a menu. */
    function ChevronIcon({ size }) {
      return h('svg', {
        viewBox: '0 0 24 24', width: size, height: size, fill: 'none',
        stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round',
        'aria-hidden': true, focusable: false,
      }, h('path', { d: 'M7 10l5 5 5-5' }));
    }

    /** Menu ids for aria wiring. */
    let menuSequence = 0;

    /**
     * A button that opens a portal-rendered menu. The header action band clips
     * its overflow, so the menu is rendered into the document body and placed
     * against the button's own rectangle, flipping above when the viewport has
     * no room below. A failed selection keeps the menu open with the reason;
     * a success closes it and returns focus to the trigger. Tab is bridged so
     * the portaled list keeps the in-place order, as the Host's menus do.
     */
    function Dropdown({ label, title, icon, heading, items, emptyText, busyLabel, notice, onSelect, t }) {
      const [open, setOpen] = useState(false);
      const [anchor, setAnchor] = useState(null);
      const [active, setActive] = useState(0);
      const [busy, setBusy] = useState(false);
      const [error, setError] = useState(null);
      const buttonRef = useRef(null);
      const menuRef = useRef(null);
      const itemRefs = useRef([]);
      const menuId = useRef(null);
      if (menuId.current === null) menuId.current = `dshFork-menu-${(menuSequence += 1)}`;
      const headingId = `${menuId.current}-heading`;

      const close = useCallback((restoreFocus) => {
        setOpen(false);
        setError(null);
        if (restoreFocus === true && buttonRef.current !== null) buttonRef.current.focus();
      }, []);

      const place = useCallback(() => {
        const rect = buttonRef.current === null ? undefined : buttonRef.current.getBoundingClientRect();
        if (rect === undefined) return;
        if (rect.bottom + 340 > window.innerHeight && rect.top > 340) {
          setAnchor({ bottom: window.innerHeight - rect.top + 4, left: rect.left });
        } else {
          setAnchor({ top: rect.bottom + 4, left: rect.left });
        }
      }, []);

      const show = useCallback(() => {
        const current = items.findIndex((item) => item.selected === true);
        setActive(current === -1 ? 0 : current);
        setError(null);
        place();
        setOpen(true);
      }, [items, place]);

      useEffect(() => {
        if (!open) return undefined;
        const onPointerDown = (event) => {
          const target = event.target;
          if (buttonRef.current !== null && buttonRef.current.contains(target)) return;
          if (menuRef.current !== null && menuRef.current.contains(target)) return;
          close(false);
        };
        const onKeyDown = (event) => {
          if (event.key !== 'Escape') return;
          event.stopPropagation();
          close(true);
        };
        document.addEventListener('mousedown', onPointerDown, true);
        document.addEventListener('keydown', onKeyDown, true);
        window.addEventListener('resize', place);
        window.addEventListener('scroll', place, true);
        return () => {
          document.removeEventListener('mousedown', onPointerDown, true);
          document.removeEventListener('keydown', onKeyDown, true);
          window.removeEventListener('resize', place);
          window.removeEventListener('scroll', place, true);
        };
      }, [open, close, place]);

      useEffect(() => {
        if (!open) return;
        const item = itemRefs.current[active];
        if (item !== undefined && item !== null) item.focus();
      }, [open, active, items.length]);

      const choose = async (item) => {
        if (busy) return;
        setBusy(true);
        setError(null);
        try {
          await onSelect(item);
          close(false);
          if (buttonRef.current !== null) buttonRef.current.focus();
        } catch (reason) {
          const raw = failureText(reason);
          setError(raw === null ? t('failed') : translateRefusal(raw, t));
        } finally {
          setBusy(false);
        }
      };

      const onMenuKeyDown = (event) => {
        if (event.key === 'ArrowDown') {
          event.preventDefault();
          setActive(index => (index + 1) % Math.max(items.length, 1));
        } else if (event.key === 'ArrowUp') {
          event.preventDefault();
          setActive(index => (index - 1 + Math.max(items.length, 1)) % Math.max(items.length, 1));
        } else if (event.key === 'Home') {
          event.preventDefault();
          setActive(0);
        } else if (event.key === 'End') {
          event.preventDefault();
          setActive(Math.max(items.length - 1, 0));
        } else if (event.key === 'Tab') {
          event.preventDefault();
          const last = items.length - 1;
          if ((event.shiftKey && active <= 0) || (!event.shiftKey && active >= last)) {
            close(true);
          } else {
            setActive(index => index + (event.shiftKey ? -1 : 1));
          }
        } else if (event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
          close(true);
        }
      };

      const button = h('button', {
        type: 'button',
        className: 'dshFork-button',
        ref: buttonRef,
        title: busy ? busyLabel : title,
        'aria-label': busy ? busyLabel : label,
        'aria-haspopup': 'menu',
        'aria-expanded': open,
        'aria-busy': busy,
        'aria-controls': open && items.length > 0 ? menuId.current : undefined,
        onClick: () => { if (!busy) { if (open) close(false); else show(); } },
      }, icon, h(ChevronIcon, { size: 12 }));

      if (!open || anchor === null) return button;

      const shownError = error ?? notice ?? null;
      const style = anchor.bottom === undefined
        ? { top: `${anchor.top}px`, left: `${anchor.left}px` }
        : { bottom: `${anchor.bottom}px`, left: `${anchor.left}px` };

      const menu = h('div', {
        className: 'dshFork-menu', ref: menuRef, style, onKeyDown: onMenuKeyDown,
      },
      shownError === null ? null : h('div', { className: 'dshFork-error', role: 'alert' }, shownError),
      heading === undefined ? null : h('span', { className: 'dshFork-heading', id: headingId }, heading),
      items.length === 0
        ? (shownError === null ? h('div', { className: 'dshFork-empty' }, emptyText) : null)
        : h('div', {
          className: 'dshFork-menuList', role: 'menu', id: menuId.current,
          'aria-labelledby': heading === undefined ? undefined : headingId, 'aria-busy': busy,
        },
        items.map((item, index) => h('button', {
          key: item.id, type: 'button', role: 'menuitemradio', className: 'dshFork-item',
          disabled: item.disabled === true, tabIndex: index === active ? 0 : -1,
          'aria-checked': item.selected === true ? 'true' : 'false',
          ref: (element) => { itemRefs.current[index] = element; },
          onClick: () => { void choose(item); },
        },
        h('span', { className: 'dshFork-itemName' },
          item.label,
          item.badge === undefined ? null : h('span', { className: 'dshFork-itemBadge' }, item.badge)),
        item.description === undefined ? null : h('span', { className: 'dshFork-itemDescription' }, item.description)))));

      // The trigger stays mounted while the menu is open so the header layout
      // and focus restoration keep working.
      return h(React.Fragment, null, button, ReactDOM.createPortal(menu, document.body));
    }

    /**
     * The localized display copy of one roster preset, mirroring the Host's
     * rule: a shipped preset resolves through the dictionaries; user-authored
     * metadata is never translated.
     */
    function presetDisplay(preset, t, officialT) {
      if (preset.name === undefined && BUILT_IN_PRESET_IDS.has(preset.id)) {
        const nameKey = `preset${preset.id.charAt(0).toUpperCase()}${preset.id.slice(1)}Name`;
        const descriptionKey = `preset${preset.id.charAt(0).toUpperCase()}${preset.id.slice(1)}Description`;
        // Prefer the official display copy (every language DSH ships); fall
        // back to this plugin's dictionaries when it is not registered.
        const officialName = typeof officialT === 'function' ? officialT(nameKey) : nameKey;
        const officialDescription = typeof officialT === 'function' ? officialT(descriptionKey) : descriptionKey;
        const name = officialName !== nameKey ? officialName : t(nameKey);
        const description = officialDescription !== descriptionKey ? officialDescription : t(descriptionKey);
        return {
          name: name === nameKey ? preset.id : name,
          description: description === descriptionKey ? undefined : description,
        };
      }
      return { name: preset.name ?? preset.id, description: preset.description };
    }

    /**
     * The session header's agent-preset control. It renders only when the
     * session records a preset and hands the choice to the Host command. A
     * switch that drops tools the history used still applies; the tools it
     * reports are surfaced as a notification.
     */
    function PresetControl({ ctx, sessionId, useSessions, t }) {
      const officialT = ctx.locale.bind('settings.agentPreset');
      const current = useSessions((state) => {
        const value = state.byId[sessionId]?.projectionValues?.agentPreset;
        return typeof value === 'string' ? value : undefined;
      });
      const [presets, setPresets] = useState([]);
      const [rosterError, setRosterError] = useState(null);

      const load = useCallback(() => {
        void ctx.remote.agentPresets.list().then((result) => {
          if (!result.ok) { setRosterError(failureText(result.error)); return; }
          setRosterError(null);
          setPresets(result.value.presets);
        }, (reason) => { setRosterError(failureText(reason)); });
      }, [ctx]);

      useEffect(() => {
        if (current !== undefined) load();
      }, [current, load]);

      if (current === undefined) return null;

      const shownRosterError = rosterError === null ? null : translateRefusal(rosterError, t);
      const items = presets.map((preset) => {
        const display = presetDisplay(preset, t, officialT);
        return {
          id: preset.id,
          label: display.name,
          description: preset.broken !== undefined ? preset.broken : display.description,
          selected: preset.id === current,
          badge: preset.isDefault === true ? t('defaultBadge') : undefined,
          disabled: preset.broken !== undefined,
        };
      });

      const choose = async (item) => {
        const result = await ctx.remote.commands.execute(sessionId, `/agent-preset ${item.id}`, []);
        if (!result.ok) throw new Error(failureText(result.error) ?? t('failed'));
        const execution = result.value;
        if (execution === undefined) throw new Error(t('failed'));
        if (execution.result.kind === 'error') throw new Error(execution.result.text ?? t('failed'));
        // The session stream renders the command's result text verbatim, so the
        // Host phrases it as a plain English sentence. The missing-tool list is
        // re-extracted from that fixed phrasing to raise the localized notice;
        // the phrasing is pinned by the Host tests.
        const switchedText = execution.result.text ?? '';
        if (switchedText.startsWith(SWITCHED_PREFIX)) {
          const missing = /This preset no longer provides: (.+)\.$/.exec(switchedText)?.[1] ?? '';
          if (missing !== '') ctx.contextMenus.notify(t('switchWarning', { tools: missing }));
        }
        load();
      };

      const recorded = presets.find((preset) => preset.id === current);
      const label = t('presetButton', { name: recorded === undefined ? current : presetDisplay(recorded, t, officialT).name });
      return h(Dropdown, {
        label,
        title: shownRosterError === null ? label : shownRosterError,
        icon: h(HostIcon, { inner: AGENT_PRESET_ICON_INNER, size: 14 }),
        heading: t('presetMenu'),
        items,
        emptyText: t('emptyPresets'),
        notice: shownRosterError,
        busyLabel: t('working'),
        onSelect: choose,
        t,
      });
    }

    /**
     * The pending fork request shared between the DOM interceptor (which sets
     * it) and the overlay dialog (which reads it). A tiny observable so the
     * two occurrences need no common ancestor.
     */
    function createForkRequestStore() {
      let value = null;
      const listeners = new Set();
      return {
        get: () => value,
        set(next) { value = next; for (const listener of listeners) listener(); },
        subscribe(listener) { listeners.add(listener); return () => { listeners.delete(listener); }; },
      };
    }
    const forkRequest = createForkRequestStore();

    /** Official fork-control labels, used only if the official dictionaries
     * are unavailable to read. The primary match reads the live dictionaries. */
    const BRANCH_BUTTON_LABELS = new Set(['在新对话中分支', 'Branch into a new conversation']);
    const FORK_MENU_LABELS = new Set(['分叉会话', 'Fork session']);
    /** Attribute of the hidden per-session marker the preset slot renders. */
    const SESSION_MARKER_ATTR = 'data-dsh-fork-session';

    /**
     * Read the session a message-bottom branch button belongs to. The preset
     * slot renders one hidden marker per conversation view, so walking up from
     * the button to the nearest ancestor carrying a marker identifies the
     * button's own view — correct with split views and after unmounts, where
     * a single last-rendered id would go stale or point at the wrong view.
     * @param branch - the clicked branch button.
     * @returns the owning session id, or null when no marker is found.
     */
    function sessionOfBranchButton(branch) {
      let node = branch;
      while (node !== null && typeof node === 'object') {
        if (typeof node.querySelector === 'function') {
          const marker = node.querySelector(`[${SESSION_MARKER_ATTR}]`);
          if (marker !== null && typeof marker.getAttribute === 'function') {
            const id = marker.getAttribute(SESSION_MARKER_ATTR);
            if (typeof id === 'string' && id !== '') return id;
          }
        }
        node = node.parentElement ?? node.parent ?? null;
      }
      return null;
    }

    /**
     * Intercept the two official fork controls at the DOM level — the same
     * browser-side technique dsh-sidebar-editor uses. Nothing is registered,
     * wrapped or patched: a capture-phase click listener recognizes the
     * official buttons by their localized labels, stops the native fork, and
     * opens this plugin's workspace/preset dialog instead. Removing the
     * listener (plugin disabled or unloaded) restores the official behavior
     * with no residue; a future DSH that renames the labels simply stops
     * matching, and the official fork keeps working.
     *
     * Sources: the sidebar row's session comes from the menu's own captured
     * target (`contextMenus.active` carries `{kind:'session', value:{sessionId}}`,
     * so duplicate titles cannot mislead it); the message-bottom button's
     * session comes from the per-view session marker.
     */
    function installForkInterceptor(ctx) {
      // Read the official dictionaries so the recognized labels follow the
      // user's language exactly as the official controls render them — every
      // language DSH ships is covered, and a DSH text update is picked up
      // automatically. bind() resolves against the currently active language
      // on every call, so a language switch needs no re-installation.
      const chatT = ctx.locale.bind('chat');
      const workspaceT = ctx.locale.bind('workspace');
      const onClick = (event) => {
        const target = event.target;
        if (target === null || typeof target.closest !== 'function') return;
        // 1) The message-bottom "branch into a new conversation" button.
        const branch = target.closest('button[aria-label]');
        if (branch !== null && typeof branch.getAttribute === 'function') {
          const label = branch.getAttribute('aria-label') ?? '';
          // The official label for the active language, with a zh/en fallback
          // in case the chat dictionary has not been registered.
          if (label === chatT('message.branch') || BRANCH_BUTTON_LABELS.has(label)) {
            // Unavailable-state buttons keep their native tooltip behavior.
            if (branch.getAttribute('aria-disabled') === 'true' || branch.hasAttribute('data-unavailable')) return;
            const sessionId = sessionOfBranchButton(branch);
            // An unidentified view leaves the official fork untouched.
            if (sessionId === null) return;
            event.preventDefault();
            event.stopImmediatePropagation();
            // The official button sits inside a data-turn-tail container naming
            // its turn; the Host cuts exactly at that turn's completed end.
            const tail = branch.closest('[data-turn-tail]');
            const turn = Number(tail?.getAttribute('data-turn-tail'));
            forkRequest.set({ sessionId, ...(Number.isFinite(turn) && turn > 0 ? { turn } : {}) });
            return;
          }
        }
        // 2) The sidebar row menu's "Fork session" item.
        if (target.closest('[role="menu"]') === null) return;
        const item = target.closest('button') ?? target;
        // The label sits in its own span, so a displayed shortcut (a separate
        // aria-hidden span) never contaminates the match.
        const labelNode = typeof item.querySelector === 'function' ? item.querySelector('[class*="itemLabel"]') : null;
        const text = labelNode !== null && typeof labelNode.textContent === 'string'
          ? labelNode.textContent.trim()
          : (typeof item.textContent === 'string' ? item.textContent.trim() : '');
        if (text !== workspaceT('menu.fork') && !FORK_MENU_LABELS.has(text)) return;
        const active = typeof ctx.contextMenus.active?.getSnapshot === 'function'
          ? ctx.contextMenus.active.getSnapshot()
          : null;
        const sessionId = active?.kind === 'session' && typeof active.value?.sessionId === 'string'
          ? active.value.sessionId
          : null;
        // A menu whose target is not a session leaves the official fork alone.
        if (sessionId === null) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        // The shared menu only closes on an outside press, so give it one.
        setTimeout(() => {
          const Press = typeof PointerEvent === 'function' ? PointerEvent : MouseEvent;
          document.body.dispatchEvent(new Press('pointerdown', { bubbles: true, cancelable: true }));
        }, 0);
        forkRequest.set({ sessionId });
      };
      document.addEventListener('click', onClick, true);
      return () => {
        document.removeEventListener('click', onClick, true);
      };
    }

    /**
     * The fork dialog: pick a workspace and an agent preset, then branch the
     * requesting session there through the Host command. An empty preset keeps
     * the source session's preset. On success the branch is renamed with the
     * next fork title and opened; a failed rename does not block the hand-off.
     */
    function ForkDialog({ ctx, t }) {
      const officialT = ctx.locale.bind('settings.agentPreset');
      const request = useSyncExternalStore(forkRequest.subscribe, forkRequest.get);
      const [workspaces, setWorkspaces] = useState([]);
      const [presets, setPresets] = useState([]);
      const [workspaceId, setWorkspaceId] = useState('');
      const [presetId, setPresetId] = useState('');
      const [busy, setBusy] = useState(false);
      const [error, setError] = useState(null);

      useEffect(() => {
        if (request === null) return undefined;
        setWorkspaceId('');
        setPresetId('');
        setError(null);
        const snapshot = ctx.workspaces.list.getSnapshot();
        setWorkspaces(Array.isArray(snapshot.items) ? snapshot.items : []);
        void ctx.remote.agentPresets.list().then((result) => {
          if (result.ok) setPresets(result.value.presets);
        }, () => {});
        return undefined;
      }, [request, ctx]);

      if (request === null) return null;

      // The workspace the source session currently belongs to — the same
      // membership the sidebar groups rows by, read locally from the
      // workspace list; no Host round trip is needed.
      const sourceWorkspace = workspaces.find((workspace) =>
        Array.isArray(workspace.sessionIds) && workspace.sessionIds.includes(request.sessionId));
      const followWorkspace = sourceWorkspace !== undefined;
      const effectiveWorkspaceId = workspaceId !== '' ? workspaceId : sourceWorkspace?.workspaceId;
      const followLabel = sourceWorkspace !== undefined
        ? t('followSourceWorkspaceName', { name: sourceWorkspace.title })
        : t('followSourceWorkspace');

      const close = () => { if (!busy) forkRequest.set(null); };

      const confirm = async () => {
        if (busy || effectiveWorkspaceId === undefined || effectiveWorkspaceId === '') return;
        // Branching runs in the background the way the official fork does:
        // the dialog closes at once and the outcome arrives as a toast, so a
        // large session never pins the dialog on a spinner.
        forkRequest.set(null);
        const fail = (message) => { ctx.contextMenus.notify(message); };
        try {
          // A dedicated RPC, not a session command: branching is not a
          // session action, so no `command/run` lands in any log and no
          // child can inherit a dangling in-flight command. The namespace is
          // the one this plugin mounted in apply; `ctx.get` reads it at call
          // time and bypasses the inject guard for a self-provided service.
          const namespace = ctx.get('remote.dshFork');
          if (namespace === undefined) throw new Error(t('forkFailed'));
          const result = await namespace.fork({
            sessionId: request.sessionId,
            workspaceId: effectiveWorkspaceId,
            ...(presetId === '' ? {} : { presetId }),
            ...(request.turn === undefined ? {} : { turn: request.turn }),
          });
          if (!result.ok) throw new Error(failureText(result.error) ?? t('failed'));
          const outcome = result.value;
          if (outcome?.ok !== true) {
            const detail = outcome?.detail === undefined ? '' : `|${outcome.detail}`;
            throw new Error(`${REFUSAL_MARKER}${outcome?.code ?? 'fork.create-failed'}${detail}`);
          }
          const childId = outcome.sessionId;
          if (childId === undefined || childId === '') throw new Error(t('forkFailed'));
          try {
            await nameBranch(ctx, request.sessionId, childId);
          } catch (reason) {
            console.warn('dsh-fork: branch rename failed:', failureText(reason) ?? reason);
          }
          ctx.uiWorkspace.openSession(childId);
        } catch (reason) {
          const raw = failureText(reason);
          fail(raw === null ? t('forkFailed') : translateRefusal(raw, t));
        }
      };

      const onKeyDown = (event) => {
        if (event.key === 'Escape') { event.stopPropagation(); close(); }
      };

      return h('div', { className: 'dshFork-overlay', onKeyDown, onClick: (event) => { if (event.target === event.currentTarget) close(); } },
        h('div', { className: 'dshFork-dialog', role: 'dialog', 'aria-modal': true, 'aria-label': t('forkDialogTitle') },
          h('h2', { className: 'dshFork-dialogTitle' }, t('forkDialogTitle')),
          h('label', { className: 'dshFork-field' },
            h('span', { className: 'dshFork-fieldLabel' }, t('workspaceLabel')),
            h('select', {
              className: 'dshFork-select', value: workspaceId,
              onChange: (event) => { setWorkspaceId(event.target.value); },
            },
            h('option', { value: '' }, followLabel),
            workspaces.map((workspace) => h('option', { key: workspace.workspaceId, value: workspace.workspaceId }, workspace.title)))),
          h('label', { className: 'dshFork-field' },
            h('span', { className: 'dshFork-fieldLabel' }, t('presetLabel')),
            h('select', {
              className: 'dshFork-select', value: presetId,
              onChange: (event) => { setPresetId(event.target.value); },
            },
            h('option', { value: '' }, t('followSourcePreset')),
            presets.map((preset) => h('option', { key: preset.id, value: preset.id, disabled: preset.broken !== undefined }, presetDisplay(preset, t, officialT).name)))),
          error === null ? null : h('div', { className: 'dshFork-error', role: 'alert' }, error),
          h('div', { className: 'dshFork-dialogActions' },
            h('button', { type: 'button', className: 'dshFork-action', onClick: close, disabled: busy }, t('cancel')),
            h('button', {
              type: 'button', className: 'dshFork-action dshFork-actionPrimary',
              onClick: () => { void confirm(); },
              disabled: busy || (workspaceId === '' && !followWorkspace),
            }, busy ? t('working') : t('confirmFork')))));
    }

    /** Give the branch the next free fork title of its source. */
    async function nameBranch(ctx, sourceId, childId) {
      const list = ctx.sessions.list.getSnapshot();
      const sourceTitle = list.byId[sourceId]?.title;
      if (typeof sourceTitle !== 'string' || sourceTitle === '') return;
      const taken = new Set(list.ids.flatMap((id) => list.byId[id]?.title ?? []));
      const renamed = await ctx.remote.session.rename({
        sessionId: childId,
        title: increasedForkTitle(sourceTitle, taken),
      });
      if (!renamed.ok) throw new Error(failureText(renamed.error) ?? 'rename failed');
    }

    /** Increment a trailing fork number, preserving half- or full-width parentheses. */
    function incrementedTitle(title) {
      const ascii = /^(.*?)\((\d+)\)$/u.exec(title);
      if (ascii !== null && ascii[1] !== undefined && ascii[2] !== undefined) {
        return `${ascii[1]}(${BigInt(ascii[2]) + 1n})`;
      }
      const fullWidth = /^(.*?)（(\d+)）$/u.exec(title);
      if (fullWidth !== null && fullWidth[1] !== undefined && fullWidth[2] !== undefined) {
        return `${fullWidth[1]}（${BigInt(fullWidth[2]) + 1n}）`;
      }
      return `${title} (1)`;
    }

    /** The first free fork title after the source's own title. */
    function increasedForkTitle(title, taken) {
      let next = incrementedTitle(title);
      while (taken.has(next)) next = incrementedTitle(next);
      return next;
    }

    /**
     * Mount the header preset control, the sidebar fork menu entry, and the
     * fork dialog.
     * @param ctx - the browser plugin context.
     */
    async function apply(ctx) {
      ctx.effect(() => ctx.locale.register('dshFork', DICTIONARIES), 'dsh-fork: locale');
      ctx.effect(() => {
        const style = document.createElement('style');
        style.setAttribute('data-dsh-fork', '');
        style.textContent = STYLE_TEXT;
        document.head.append(style);
        return () => { style.remove(); };
      }, 'dsh-fork: styles');
      ctx.effect(() => ctx.slots.register({
        name: 'conversation.session.header.actions',
        id: 'dsh-fork-agent-preset',
        order: -9,
        locale: 'dshFork',
      }, (props) => {
        const sessionId = typeof props?.sessionId === 'string' ? props.sessionId : '';
        // A hidden per-view marker identifies which conversation a
        // message-bottom branch button belongs to, even with split views.
        return h(React.Fragment, null,
          h('span', { [SESSION_MARKER_ATTR]: sessionId, hidden: true }),
          h(PresetControl, { ctx, ...props }));
      }), 'dsh-fork: preset control');
      ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register({
        name: 'shell.overlay',
        id: 'dsh-fork-dialog',
        locale: 'dshFork',
      }, (props) => h(ForkDialog, { ctx, ...props }))), 'dsh-fork: fork dialog');
      ctx.effect(() => installForkInterceptor(ctx), 'dsh-fork: fork interception');
      // Mount the generated contribution (imported above from this package's
      // ./remote export) the way the official Client assembly mounts its own:
      // through the public $mount API, awaited in apply so the dialog only
      // talks to a namespace that exists. The disposer unmounts it when the
      // plugin is disabled or unloaded.
      const disposeMount = await ctx.remote.$mount(TYPERT_REMOTE);
      ctx.effect(() => () => disposeMount(), 'dsh-fork: fork RPC mount');
    }

export const inject = ['slots', 'sessions', 'locale', 'remote', 'remote.agentPresets', 'remote.commands', 'remote.session', 'workspaces', 'uiWorkspace', 'contextMenus'];
export { apply };
