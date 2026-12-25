import { React } from "../react";
import type { ErrorInfo, ReactNode } from "react";
import { invoke } from "../ipc/client";

interface ErrorBoundaryProps {
  name: string;
  compact?: boolean;
  resetKey?: string | number;
  children: ReactNode;
}

interface ErrorBoundaryState {
  error: Error | null;
  copied: boolean;
}

function isEnglish(): boolean {
  try {
    return document.documentElement.lang === "en";
  } catch {
    return false;
  }
}

export class ErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  private copyTimer: number | null = null;

  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { error: null, copied: false };
  }

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    const stack = [error?.stack || "", info?.componentStack || ""]
      .filter(Boolean)
      .join("\n")
      .slice(0, 1500);
    void invoke("frontend_log_error", {
      source: this.props.name || "ui",
      message: error?.message || String(error),
      stack,
    }).catch(() => {});
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps) {
    if (this.state.error && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ error: null, copied: false });
    }
  }

  componentWillUnmount() {
    if (this.copyTimer !== null) {
      window.clearTimeout(this.copyTimer);
      this.copyTimer = null;
    }
  }

  private reset = () => {
    this.setState({ error: null, copied: false });
  };

  private copyError = () => {
    const err = this.state.error;
    if (!err) return;
    const text = `[Woods Island · ${this.props.name}]\n${err.message}\n${(err.stack || "").slice(0, 1000)}`;
    void invoke("clip_set_text", { text })
      .then(() => {
        this.setState({ copied: true });
        if (this.copyTimer !== null) window.clearTimeout(this.copyTimer);
        this.copyTimer = window.setTimeout(() => {
          this.setState({ copied: false });
          this.copyTimer = null;
        }, 1800);
      })
      .catch(() => {});
  };

  render() {
    if (!this.state.error) return this.props.children;
    const en = isEnglish();
    const message = (this.state.error.message || String(this.state.error)).slice(
      0,
      240,
    );

    if (this.props.compact) {
      return (
        <div
          data-error-boundary={this.props.name}
          className="flex h-[180px] flex-col items-center justify-center gap-2.5 rounded-2xl bg-[#1c1d22] px-4 text-center ring-1 ring-white/10"
        >
          <p className="text-[12.5px] font-medium text-white/85">
            {en
              ? "Preview could not be loaded"
              : "Не удалось отобразить предпросмотр"}
          </p>
          <p className="max-w-[360px] truncate font-mono text-[11px] text-white/45">
            {message}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={this.reset}
              className="press h-7 rounded-full bg-white px-3 text-[11.5px] font-semibold text-black hover:bg-white/90"
            >
              {en ? "Retry" : "Повторить"}
            </button>
            <button
              type="button"
              onClick={this.copyError}
              className="press h-7 rounded-full bg-white/10 px-3 text-[11.5px] text-white/85 hover:bg-white/15"
            >
              {this.state.copied
                ? en
                  ? "Copied"
                  : "Скопировано"
                : en
                  ? "Copy error"
                  : "Скопировать ошибку"}
            </button>
          </div>
        </div>
      );
    }

    return (
      <div
        data-error-boundary={this.props.name}
        className="flex min-h-[160px] flex-col items-center justify-center gap-3 rounded-2xl bg-[#14151a] p-6 text-center text-white ring-1 ring-white/10"
      >
        <h3 className="text-[14px] font-semibold text-white">
          {en ? "Something went wrong here" : "В этом разделе произошла ошибка"}
        </h3>
        <p className="max-w-[440px] break-words font-mono text-[11.5px] leading-relaxed text-white/55">
          {message}
        </p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={this.reset}
            className="press h-8 rounded-full bg-white px-4 text-[12px] font-semibold text-black hover:bg-white/90"
          >
            {en ? "Reload section" : "Перезагрузить раздел"}
          </button>
          <button
            type="button"
            onClick={this.copyError}
            className="press h-8 rounded-full bg-white/10 px-4 text-[12px] text-white/85 hover:bg-white/15"
          >
            {this.state.copied
              ? en
                ? "Copied"
                : "Скопировано"
              : en
                ? "Copy error"
                : "Скопировать ошибку"}
          </button>
        </div>
      </div>
    );
  }
}
