import { React } from "../react";
import type { CSSProperties } from "react";
import { H as t } from "../compat/shared.js";
import { ot as useIslandStore } from "../compat/island-store.js";
import {
  agentBrand,
  agentStateMeta,
  formatAgentAction,
  sortLiveAgents,
  type AgentBrandInfo,
} from "./meta";
import "./agents.css";

export {
  agentBrand,
  agentStateMeta,
  formatAgentAction,
  sortLiveAgents,
  type AgentBrandInfo,
};

export interface LiveAgentRecord {
  id: string;
  agent: string;
  state: string;
  project?: string;
  message?: string;
  at?: number;
}

export function agentCssVars(agent?: string | null): CSSProperties {
  const brand = agentBrand(agent);
  return {
    "--agent-accent": brand.accent,
    "--agent-glow": brand.glow,
    "--agent-ring": brand.ring,
    "--agent-bg": brand.bg,
  } as CSSProperties;
}

export function AgentGlyph({
  agent,
  size = 16,
  className = "",
}: {
  agent?: string | null;
  size?: number;
  className?: string;
}) {
  const uid = React.useId().replace(/[:]/g, "");
  const key = String(agent ?? "").trim().toLowerCase();

  if (key === "antigravity") {
    const gradId = `wi-ag-${uid}`;
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        className={className}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={gradId} x1="3" y1="20" x2="21" y2="4" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#4285F4" />
            <stop offset="38%" stopColor="#34A853" />
            <stop offset="72%" stopColor="#FBBC05" />
            <stop offset="100%" stopColor="#EA4335" />
          </linearGradient>
        </defs>
        <path
          fill={`url(#${gradId})`}
          d="M19.94 20.59c1.09.82 2.73.27 1.23-1.23C16.67 15 17.62 3 12.03 3S7.39 15 2.89 19.36c-1.64 1.64.14 2.05 1.23 1.23c4.23-2.86 3.95-7.91 7.91-7.91s3.68 5.05 7.91 7.91"
        />
      </svg>
    );
  }

  if (key === "claude") {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="#E88D67"
        className={className}
        aria-hidden="true"
      >
        <path
          fillRule="evenodd"
          d="M4.709 15.955l4.72-2.647.08-.23-.08-.128H9.2l-.79-.048-2.698-.073-2.339-.097-2.266-.122-.571-.121L0 11.784l.055-.352.48-.321.686.06 1.52.103 2.278.158 1.652.097 2.449.255h.389l.055-.157-.134-.098-.103-.097-2.358-1.596-2.552-1.688-1.336-.972-.724-.491-.364-.462-.158-1.008.656-.722.881.06.225.061.893.686 1.908 1.476 2.491 1.833.365.304.145-.103.019-.073-.164-.274-1.355-2.446-1.446-2.49-.644-1.032-.17-.619a2.97 2.97 0 01-.104-.729L6.283.134 6.696 0l.996.134.42.364.62 1.414 1.002 2.229 1.555 3.03.456.898.243.832.091.255h.158V9.01l.128-1.706.237-2.095.23-2.695.08-.76.376-.91.747-.492.584.28.48.685-.067.444-.286 1.851-.559 2.903-.364 1.942h.212l.243-.242.985-1.306 1.652-2.064.73-.82.85-.904.547-.431h1.033l.76 1.129-.34 1.166-1.064 1.347-.881 1.142-1.264 1.7-.79 1.36.073.11.188-.02 2.856-.606 1.543-.28 1.841-.315.833.388.091.395-.328.807-1.969.486-2.309.462-3.439.813-.042.03.049.061 1.549.146.662.036h1.622l3.02.225.79.522.474.638-.079.485-1.215.62-1.64-.389-3.829-.91-1.312-.329h-.182v.11l1.093 1.068 2.006 1.81 2.509 2.33.127.578-.322.455-.34-.049-2.205-1.657-.851-.747-1.926-1.62h-.128v.17l.444.649 2.345 3.521.122 1.08-.17.353-.608.213-.668-.122-1.374-1.925-1.415-2.167-1.143-1.943-.14.08-.674 7.254-.316.37-.729.28-.607-.461-.322-.747.322-1.476.389-1.924.315-1.53.286-1.9.17-.632-.012-.042-.14.018-1.434 1.967-2.18 2.945-1.726 1.845-.414.164-.717-.37.067-.662.401-.589 2.388-3.036 1.44-1.882.93-1.086-.006-.158h-.055L4.132 18.56l-1.13.146-.487-.456.061-.746.231-.243 1.908-1.312-.006.006z"
        />
      </svg>
    );
  }

  if (key === "codex") {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="#F8FAFC"
        fillRule="evenodd"
        className={className}
        aria-hidden="true"
      >
        <path d="M9.205 8.658v-2.26c0-.19.072-.333.238-.428l4.543-2.616c.619-.357 1.356-.523 2.117-.523 2.854 0 4.662 2.212 4.662 4.566 0 .167 0 .357-.024.547l-4.71-2.759a.797.797 0 00-.856 0l-5.97 3.473zm10.609 8.8V12.06c0-.333-.143-.57-.429-.737l-5.97-3.473 1.95-1.118a.433.433 0 01.476 0l4.543 2.617c1.309.76 2.189 2.378 2.189 3.948 0 1.808-1.07 3.473-2.76 4.163zM7.802 12.703l-1.95-1.142c-.167-.095-.239-.238-.239-.428V5.899c0-2.545 1.95-4.472 4.591-4.472 1 0 1.927.333 2.712.928L8.23 5.067c-.285.166-.428.404-.428.737v6.898zM12 15.128l-2.795-1.57v-3.33L12 8.658l2.795 1.57v3.33L12 15.128zm1.796 7.23c-1 0-1.927-.332-2.712-.927l4.686-2.712c.285-.166.428-.404.428-.737v-6.898l1.974 1.142c.167.095.238.238.238.428v5.233c0 2.545-1.974 4.472-4.614 4.472zm-5.637-5.303l-4.544-2.617c-1.308-.761-2.188-2.378-2.188-3.948A4.482 4.482 0 014.21 6.327v5.423c0 .333.143.571.428.738l5.947 3.449-1.95 1.118a.432.432 0 01-.476 0zm-.262 3.9c-2.688 0-4.662-2.021-4.662-4.519 0-.19.024-.38.047-.57l4.686 2.71c.286.167.571.167.856 0l5.97-3.448v2.26c0 .19-.07.333-.237.428l-4.543 2.616c-.619.357-1.356.523-2.117.523zm5.899 2.83a5.947 5.947 0 005.827-4.756C22.287 18.339 24 15.84 24 13.296c0-1.665-.713-3.282-1.998-4.448.119-.5.19-.999.19-1.498 0-3.401-2.759-5.947-5.946-5.947-.642 0-1.26.095-1.88.31A5.962 5.962 0 0010.205 0a5.947 5.947 0 00-5.827 4.757C1.713 5.447 0 7.945 0 10.49c0 1.666.713 3.283 1.998 4.448-.119.5-.19 1-.19 1.499 0 3.401 2.759 5.946 5.946 5.946.642 0 1.26-.095 1.88-.309a5.96 5.96 0 004.162 1.713z" />
      </svg>
    );
  }

  if (key === "deepseek") {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="#5786FE"
        className={className}
        aria-hidden="true"
      >
        <path d="M23.748 4.651c-.254-.124-.364.113-.512.233-.051.04-.094.09-.137.137-.372.397-.806.657-1.373.626-.829-.046-1.537.214-2.163.848-.133-.782-.575-1.248-1.247-1.548-.352-.155-.708-.311-.955-.65-.172-.24-.219-.509-.305-.774-.055-.16-.11-.323-.293-.35-.2-.031-.278.136-.356.276-.313.572-.434 1.202-.422 1.84.027 1.436.633 2.58 1.838 3.393.137.094.172.187.129.323-.082.28-.18.553-.266.833-.055.179-.137.218-.328.14a5.5 5.5 0 0 1-1.737-1.179c-.857-.828-1.631-1.743-2.597-2.46a12 12 0 0 0-.689-.47c-.985-.957.13-1.743.387-1.836.27-.098.094-.433-.778-.428-.872.003-1.67.295-2.687.685a3 3 0 0 1-.465.136 9.6 9.6 0 0 0-2.883-.101c-1.885.21-3.39 1.1-4.497 2.622C.082 8.776-.231 10.854.152 13.02c.403 2.284 1.568 4.175 3.36 5.653 1.857 1.533 3.997 2.284 6.438 2.14 1.482-.085 3.132-.284 4.994-1.86.47.234.962.328 1.78.398.629.058 1.235-.031 1.705-.129.735-.155.684-.836.418-.961-2.155-1.004-1.682-.595-2.112-.926 1.095-1.295 2.768-3.598 3.284-6.733.05-.346.115-.834.108-1.114-.004-.171.035-.238.23-.257a4.2 4.2 0 0 0 1.545-.475c1.397-.763 1.96-2.016 2.093-3.517.02-.23-.004-.467-.247-.588M11.58 18.168c-2.088-1.642-3.101-2.183-3.52-2.16-.39.024-.32.472-.234.763.09.288.207.487.371.74.114.167.192.416-.113.603-.673.416-1.842-.14-1.897-.168-1.361-.801-2.5-1.86-3.301-3.306-.775-1.393-1.225-2.888-1.299-4.482-.02-.385.094-.522.477-.592a4.7 4.7 0 0 1 1.53-.038c2.131.311 3.946 1.264 5.467 2.774.868.86 1.525 1.887 2.202 2.89.72 1.066 1.494 2.082 2.48 2.915.348.291.626.513.892.677-.802.09-2.14.109-3.055-.615zm1.001-6.44a.306.306 0 0 1 .415-.287.3.3 0 0 1 .113.074.3.3 0 0 1 .086.214c0 .17-.136.307-.308.307a.303.303 0 0 1-.306-.307m3.11 1.596c-.2.081-.4.151-.591.16a1.25 1.25 0 0 1-.798-.254c-.274-.23-.47-.358-.551-.758a1.7 1.7 0 0 1 .015-.588c.07-.327-.007-.537-.238-.727-.188-.156-.426-.199-.689-.199a.6.6 0 0 1-.254-.078.253.253 0 0 1-.114-.358 1 1 0 0 1 .192-.21c.356-.202.767-.136 1.146.016.352.144.618.408 1.001.782.392.451.462.576.685.915.176.264.336.536.446.848.066.194-.02.353-.25.45" />
      </svg>
    );
  }

  if (key === "opencode") {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        className={className}
        aria-hidden="true"
      >
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M4 3h16v18H4V3zm4 4v10h8V7H8z"
          fill="#F1F5F9"
        />
        <rect x="9.5" y="9" width="5" height="6.5" fill="rgba(241,245,249,0.28)" />
      </svg>
    );
  }

  if (key === "hermes") {
    const gradId = `wi-hm-${uid}`;
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        className={className}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={gradId} x1="2" y1="6" x2="22" y2="18" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F59E0B" />
            <stop offset="55%" stopColor="#FBBF24" />
            <stop offset="100%" stopColor="#FEF08A" />
          </linearGradient>
        </defs>
        <path
          fill={`url(#${gradId})`}
          d="M12 6.5c1.8 0 3.2 1.4 3.2 3.2 0 .6-.2 1.2-.5 1.7L22 8.2c-.8 2.3-2.5 3.8-5.1 4.1 1.6.8 2.5 1.4 3.3 2.3-1.8.4-3.7.3-5.3-.5-.3 1.7-1.2 3.6-2.9 5.4-1.7-1.8-2.6-3.7-2.9-5.4-1.6.8-3.5.9-5.3.5.8-.9 1.7-1.5 3.3-2.3-2.6-.3-4.3-1.8-5.1-4.1l7.3 3.2c-.3-.5-.5-1.1-.5-1.7 0-1.8 1.4-3.2 3.2-3.2Z"
        />
      </svg>
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d="M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2L12 3Z" />
    </svg>
  );
}

export function AgentStatusPill({
  state,
  en = false,
  label,
}: {
  state: string;
  en?: boolean;
  label?: string;
}) {
  const meta = agentStateMeta(state, en);
  return (
    <span className="wi-agent-pill" data-state={state}>
      <span className="wi-agent-pill-dot" aria-hidden="true" />
      <span>{label ?? meta.label}</span>
    </span>
  );
}

export function AgentAvatar({
  agent,
  state = "idle",
  size = "md",
}: {
  agent?: string | null;
  state?: string;
  size?: "sm" | "md";
}) {
  const brand = agentBrand(agent);
  const iconSize = size === "sm" ? 18 : 22;

  return (
    <span
      data-agent-avatar={brand.id}
      className={`wi-agent-avatar wi-agent-avatar--${size}`}
      style={agentCssVars(brand.id)}
    >
      <span className="wi-agent-avatar-box">
        <AgentGlyph agent={brand.id} size={iconSize} />
      </span>
      {state === "working" && (
        <svg className="wi-agent-ring-spin" viewBox="0 0 40 40" aria-hidden="true">
          <path
            d="M20 2.5 A17.5 17.5 0 0 1 37.5 20"
            fill="none"
            stroke={brand.accent}
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        </svg>
      )}
      {state === "waiting" && (
        <span className="wi-agent-corner-badge" data-state="waiting" aria-hidden="true" />
      )}
      {state === "done" && (
        <span className="wi-agent-corner-badge" data-state="done" aria-hidden="true">
          <svg
            width="8.5"
            height="8.5"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="3.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <polyline points="20 6 9 17 4 12" />
          </svg>
        </span>
      )}
      {state === "error" && (
        <span className="wi-agent-corner-badge" data-state="error" aria-hidden="true">
          <svg
            width="8.5"
            height="8.5"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="3.2"
            strokeLinecap="round"
          >
            <line x1="12" y1="6" x2="12" y2="14" />
            <circle cx="12" cy="18.2" r="0.8" fill="currentColor" />
          </svg>
        </span>
      )}
    </span>
  );
}

export function AgentPillBadge({
  agents,
  en = false,
}: {
  agents: LiveAgentRecord[];
  en?: boolean;
}) {
  const ordered = sortLiveAgents(agents);
  const primary = ordered[0];
  if (!primary) return null;
  const topState = primary.state;
  const brand = agentBrand(primary.agent);

  const tooltip = ordered
    .map((item) => {
      const b = agentBrand(item.agent);
      const st = agentStateMeta(item.state, en).label;
      const act = formatAgentAction(item.message, en);
      const parts = [b.name, act || st];
      if (item.project) parts.push(item.project);
      return parts.join(" · ");
    })
    .join("\n");

  const ringColor =
    topState === "waiting"
      ? "#ffb340"
      : topState === "done"
        ? "#34d399"
        : topState === "error"
          ? "#ef4444"
          : brand.accent;

  return (
    <span
      data-agent-badge={topState}
      data-agent-provider={brand.id}
      data-agent-count={ordered.length}
      title={tooltip}
      className="wi-agent-pill-badge"
      style={{ color: ringColor }}
    >
      {topState === "working" ? (
        <svg
          className="absolute inset-0 animate-spin [animation-duration:1.15s]"
          viewBox="0 0 18 18"
          aria-hidden="true"
        >
          <circle
            cx="9"
            cy="9"
            r="7.4"
            fill="none"
            stroke="color-mix(in srgb, var(--color-ink) 16%, transparent)"
            strokeWidth="1.7"
          />
          <path
            d="M9 1.6 A7.4 7.4 0 0 1 16.4 9"
            fill="none"
            stroke={brand.accent}
            strokeWidth="1.7"
            strokeLinecap="round"
          />
        </svg>
      ) : (
        <span
          className={`absolute inset-0 rounded-full ${topState === "waiting" ? "animate-pulse" : ""}`}
          style={{
            boxShadow: `inset 0 0 0 1.4px ${ringColor}`,
            background: `${ringColor}20`,
          }}
        />
      )}
      {topState === "done" ? (
        <svg
          width="9"
          height="9"
          viewBox="0 0 24 24"
          fill="none"
          stroke={ringColor}
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <polyline points="20 6 9 17 4 12" />
        </svg>
      ) : (
        <AgentGlyph agent={brand.id} size={10} />
      )}
      {ordered.length > 1 && (
        <span className="wi-agent-pill-count" aria-hidden="true">
          {ordered.length > 9 ? "9+" : ordered.length}
        </span>
      )}
    </span>
  );
}

const EMPTY_AGENTS: LiveAgentRecord[] = [];

function AgentRowCard({
  item,
  en,
}: {
  item: LiveAgentRecord;
  en: boolean;
}) {
  const brand = agentBrand(item.agent);
  const action =
    formatAgentAction(item.message, en) ||
    (item.state === "waiting"
      ? en
        ? "Waiting for your reply"
        : "Ждёт вашего ответа"
      : item.state === "done"
        ? en
          ? "Task finished"
          : "Задача завершена"
        : item.state === "error"
          ? en
            ? "Finished with an error"
            : "Завершилось с ошибкой"
          : en
            ? "Working in background"
            : "Работает в фоне");

  return (
    <div
      data-home-agent-row={brand.id}
      data-agent-state={item.state}
      className="wi-agent-card"
      style={agentCssVars(brand.id)}
    >
      <AgentAvatar agent={brand.id} state={item.state} size="sm" />
      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="truncate text-[12.5px] font-semibold text-ink">
            {brand.name}
          </span>
          {item.project && (
            <span className="max-w-[120px] shrink-0 truncate rounded-md bg-white/[0.08] px-1.5 py-0.5 text-[10px] font-medium text-ink-3">
              {item.project}
            </span>
          )}
        </div>
        <div className="truncate text-[11px] text-ink-2">{action}</div>
      </div>
      <AgentStatusPill state={item.state} en={en} />
      {item.state === "working" && (
        <span className="wi-agent-shimmer" aria-hidden="true" />
      )}
    </div>
  );
}

export function ActiveAgentsStrip() {
  const enabled = useIslandStore(
    (s: any) => s.settings?.agentsStatus !== false,
  );
  const agents: LiveAgentRecord[] = useIslandStore((s: any) =>
    Array.isArray(s.agents) ? s.agents : EMPTY_AGENTS,
  );
  const en = t("ru", "en") === "en";

  if (!enabled || agents.length === 0) return null;

  const ordered = sortLiveAgents(agents);
  if (ordered.length === 1) {
    return (
      <div data-home-agents className="wi-agents-deck">
        <AgentRowCard item={ordered[0]} en={en} />
      </div>
    );
  }

  const uniqueBrands: string[] = [];
  for (const item of ordered) {
    const id = agentBrand(item.agent).id;
    if (!uniqueBrands.includes(id)) uniqueBrands.push(id);
    if (uniqueBrands.length >= 4) break;
  }

  return (
    <div data-home-agents className="wi-agents-deck">
      <div className="wi-agents-deck-head">
        <span>
          {en
            ? `AI agents · ${ordered.length} active`
            : `ИИ-агенты · ${ordered.length} активных`}
        </span>
        <span className="wi-agents-stack" aria-hidden="true">
          {uniqueBrands.map((id) => (
            <span
              key={id}
              className="wi-agents-stack-chip"
              style={agentCssVars(id)}
            >
              <AgentGlyph agent={id} size={11} />
            </span>
          ))}
        </span>
      </div>
      <div className="wi-agents-list scroll-thin">
        {ordered.map((item) => (
          <AgentRowCard
            key={item.id || `${item.agent}-${item.project ?? ""}-${item.at ?? 0}`}
            item={item}
            en={en}
          />
        ))}
      </div>
    </div>
  );
}
