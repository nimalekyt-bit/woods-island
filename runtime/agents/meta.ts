export interface AgentBrandInfo {
  id: string;
  name: string;
  accent: string;
  bg: string;
  ring: string;
  glow: string;
  hintRu: string;
  hintEn: string;
}

const BRANDS: Record<string, AgentBrandInfo> = {
  antigravity: {
    id: "antigravity",
    name: "Antigravity",
    accent: "#7ba7ff",
    bg: "rgba(66, 133, 244, 0.14)",
    ring: "rgba(123, 167, 255, 0.34)",
    glow: "rgba(99, 132, 255, 0.26)",
    hintRu: "IDE и ИИ-агент · ~/.gemini/config/hooks.json",
    hintEn: "IDE & AI agent · ~/.gemini/config/hooks.json",
  },
  claude: {
    id: "claude",
    name: "Claude Code",
    accent: "#e88d67",
    bg: "rgba(217, 119, 87, 0.14)",
    ring: "rgba(242, 163, 121, 0.34)",
    glow: "rgba(217, 119, 87, 0.26)",
    hintRu: "Терминальный агент · ~/.claude/settings.json",
    hintEn: "Terminal agent · ~/.claude/settings.json",
  },
  codex: {
    id: "codex",
    name: "Codex",
    accent: "#34d399",
    bg: "rgba(16, 163, 127, 0.14)",
    ring: "rgba(52, 211, 153, 0.32)",
    glow: "rgba(16, 163, 127, 0.24)",
    hintRu: "Агент OpenAI · ~/.codex/hooks.json",
    hintEn: "OpenAI agent · ~/.codex/hooks.json",
  },
  opencode: {
    id: "opencode",
    name: "opencode",
    accent: "#e2e8f0",
    bg: "rgba(255, 255, 255, 0.08)",
    ring: "rgba(226, 232, 240, 0.24)",
    glow: "rgba(226, 232, 240, 0.14)",
    hintRu: "Плагин ~/.config/opencode/plugins",
    hintEn: "Plugin in ~/.config/opencode/plugins",
  },
  hermes: {
    id: "hermes",
    name: "Hermes",
    accent: "#fbbf24",
    bg: "rgba(245, 158, 11, 0.14)",
    ring: "rgba(251, 191, 36, 0.34)",
    glow: "rgba(245, 158, 11, 0.24)",
    hintRu: "Автономный агент · локальные хуки",
    hintEn: "Autonomous agent · local hooks",
  },
  deepseek: {
    id: "deepseek",
    name: "DeepSeek Harness",
    accent: "#5b88ff",
    bg: "rgba(77, 107, 254, 0.15)",
    ring: "rgba(107, 148, 255, 0.34)",
    glow: "rgba(77, 107, 254, 0.26)",
    hintRu: "Локальный агент DeepSeek",
    hintEn: "Local DeepSeek agent",
  },
};

const FALLBACK_BRAND: AgentBrandInfo = {
  id: "agent",
  name: "AI Agent",
  accent: "#c4a7ff",
  bg: "rgba(196, 167, 255, 0.15)",
  ring: "rgba(196, 167, 255, 0.30)",
  glow: "rgba(196, 167, 255, 0.22)",
  hintRu: "ИИ-агент",
  hintEn: "AI agent",
};

export function agentBrand(id?: string | null): AgentBrandInfo {
  const key = String(id ?? "").trim().toLowerCase();
  return BRANDS[key] ?? (key ? { ...FALLBACK_BRAND, id: key, name: id!.trim() } : FALLBACK_BRAND);
}

const TOOL_ACTIONS: Record<string, [ru: string, en: string]> = {
  run_command: ["Выполняет команду", "Running a command"],
  bash: ["Выполняет команду", "Running a command"],
  powershell: ["Выполняет команду", "Running a command"],
  shell: ["Выполняет команду", "Running a command"],
  exec_command: ["Выполняет команду", "Running a command"],
  local_shell: ["Выполняет команду", "Running a command"],
  edit_file: ["Редактирует файл", "Editing a file"],
  replace_file_content: ["Редактирует файл", "Editing a file"],
  multi_replace_file_content: ["Редактирует файл", "Editing a file"],
  edit: ["Редактирует файл", "Editing a file"],
  multiedit: ["Редактирует файл", "Editing a file"],
  write_file: ["Записывает файл", "Writing a file"],
  write: ["Записывает файл", "Writing a file"],
  notebookedit: ["Редактирует блокнот", "Editing a notebook"],
  read_file: ["Читает код", "Reading code"],
  view_file: ["Читает код", "Reading code"],
  read: ["Читает код", "Reading code"],
  view_file_outline: ["Изучает структуру файла", "Reading file outline"],
  view_code_item: ["Изучает символ в коде", "Inspecting code item"],
  grep_search: ["Ищет по проекту", "Searching project"],
  find_by_name: ["Ищет файлы в проекте", "Finding files"],
  list_dir: ["Просматривает папку", "Listing directory"],
  glob: ["Ищет файлы в проекте", "Finding files"],
  grep: ["Ищет по проекту", "Searching project"],
  search_web: ["Ищет в сети", "Searching the web"],
  websearch: ["Ищет в сети", "Searching the web"],
  webfetch: ["Открывает страницу", "Opening a web page"],
  read_url_content: ["Читает страницу", "Reading a web page"],
  invoke_subagent: ["Запускает субагента", "Running subagent"],
  agent: ["Запускает субагента", "Running subagent"],
  task: ["Запускает субагента", "Running subagent"],
  call_mcp_tool: ["Инструмент MCP", "MCP tool"],
  update_focus: ["Планирует шаг", "Planning step"],
  update_steps: ["Обновляет список задач", "Updating task list"],
  permissionrequest: ["Ждёт разрешения", "Permission requested"],
  pretooluse: ["Готовит действие", "Preparing action"],
  posttooluse: ["Обрабатывает результат", "Processing result"],
  stop: ["Завершил ответ", "Finished reply"],
  notification: ["Отправил уведомление", "Sent notification"],
};

export function formatAgentAction(raw?: string | null, en = false): string {
  const trimmed = String(raw ?? "").trim();
  if (!trimmed) return "";
  const key = trimmed.toLowerCase();
  const known = TOOL_ACTIONS[key];
  if (known) return en ? known[1] : known[0];
  if (key.startsWith("mcp__")) {
    const cleaned = trimmed.replace(/^mcp__/i, "").replace(/__/g, " · ");
    return en ? `MCP tool: ${cleaned}` : `Инструмент MCP: ${cleaned}`;
  }
  return trimmed;
}

const STATE_PRIORITY: Record<string, number> = {
  waiting: 0,
  error: 1,
  working: 2,
  done: 3,
};

export function sortLiveAgents<T extends { state: string; at?: number }>(
  agents: T[],
): T[] {
  return [...agents].sort((a, b) => {
    const pa = STATE_PRIORITY[a.state] ?? 4;
    const pb = STATE_PRIORITY[b.state] ?? 4;
    if (pa !== pb) return pa - pb;
    return (b.at ?? 0) - (a.at ?? 0);
  });
}

export function agentStateMeta(
  state: string,
  en = false,
): { label: string; badgeClass: string; dotColor: string } {
  switch (state) {
    case "waiting":
      return {
        label: en ? "Needs reply" : "Ждёт ответа",
        badgeClass: "wi-agent-pill",
        dotColor: "#ffb340",
      };
    case "done":
      return {
        label: en ? "Done" : "Готово",
        badgeClass: "wi-agent-pill",
        dotColor: "#34d399",
      };
    case "error":
      return {
        label: en ? "Error" : "Ошибка",
        badgeClass: "wi-agent-pill",
        dotColor: "#ef4444",
      };
    case "working":
      return {
        label: en ? "Working" : "Работает",
        badgeClass: "wi-agent-pill",
        dotColor: "#7ba7ff",
      };
    default:
      return {
        label: en ? "Idle" : "Готов",
        badgeClass: "wi-agent-pill",
        dotColor: "rgba(255,255,255,0.45)",
      };
  }
}
