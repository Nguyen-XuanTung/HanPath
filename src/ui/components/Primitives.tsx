import React, { useState } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { stopAllSpeech } from "./learn/speech";

export const Card: React.FC<{
  children: React.ReactNode;
  className?: string;
  padding?: "sm" | "md" | "lg";
}> = ({ children, className = "", padding = "md" }) => {
  const padMap = {
    sm: "p-3.5",
    md: "p-5",
    lg: "p-6"
  };
  return (
    <div
      className={`min-w-0 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] ${padMap[padding]} ${className}`}
    >
      {children}
    </div>
  );
};

export const Badge: React.FC<{
  children: React.ReactNode;
  tone?: "neutral" | "jade" | "seal" | "amber";
  className?: string;
}> = ({ children, tone = "neutral", className = "" }) => {
  const styles: Record<string, string> = {
    neutral: "bg-[var(--bg-subtle)] text-[var(--text-secondary)] border-[var(--border-subtle)]",
    jade: "bg-[var(--brand-jade-soft)] text-[var(--brand-jade)] border-transparent",
    seal: "bg-[var(--accent-seal-soft)] text-[var(--accent-seal)] border-transparent",
    amber: "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/40"
  };
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium ${styles[tone]} ${className}`}
    >
      {children}
    </span>
  );
};

export const Button: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: "primary" | "secondary" | "ghost" | "danger";
    size?: "sm" | "md";
  }
> = ({ variant = "primary", size = "md", className = "", children, ...rest }) => {
  const variantStyles: Record<string, string> = {
    primary:
      "bg-[var(--brand-jade)] text-white hover:bg-[var(--brand-jade-hover)] border-transparent",
    secondary:
      "bg-[var(--bg-surface)] text-[var(--text-primary)] border-[var(--border-strong)] hover:bg-[var(--bg-subtle)]",
    ghost: "bg-transparent text-[var(--text-secondary)] border-transparent hover:bg-[var(--bg-subtle)]",
    danger: "bg-[var(--accent-seal)] text-white hover:opacity-90 border-transparent"
  };
  const sizeStyles = size === "sm" ? "px-3 py-1.5 text-xs" : "px-4 py-2 text-sm";

  return (
    <button
      type="button"
      className={`inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg border font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${variantStyles[variant]} ${sizeStyles} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
};

export function detectToneColorClass(syllable: string): string {
  if (/[āēīōūǖ]/.test(syllable)) return "text-[var(--tone-1)]";
  if (/[áéíóúǘ]/.test(syllable)) return "text-[var(--tone-2)]";
  if (/[ǎěǐǒǔǚ]/.test(syllable)) return "text-[var(--tone-3)]";
  if (/[àèìòùǜ]/.test(syllable)) return "text-[var(--tone-4)]";
  return "text-[var(--tone-5)]";
}

export const PinyinText: React.FC<{
  pinyin: string;
  colorByTone?: boolean;
  className?: string;
}> = ({ pinyin, colorByTone = true, className = "" }) => {
  if (!colorByTone) {
    return <span className={`text-[var(--text-secondary)] ${className}`}>{pinyin}</span>;
  }
  const tokens = pinyin.split(/(\s+)/);
  return (
    <span className={className}>
      {tokens.map((tok, idx) =>
        /^\s+$/.test(tok) ? (
          <React.Fragment key={idx}>{tok}</React.Fragment>
        ) : (
          <span key={idx} className={detectToneColorClass(tok)}>
            {tok}
          </span>
        )
      )}
    </span>
  );
};

export const AudioButton: React.FC<{
  textZh: string;
  rate?: number;
  label?: string;
  audioType?: "tts" | "human";
}> = ({ textZh, rate = 0.9, label = "Nghe phát âm", audioType = "tts" }) => {
  const [speaking, setSpeaking] = useState(false);
  const supported = typeof window !== "undefined" && "speechSynthesis" in window;

  const handlePlay = () => {
    if (!supported || !textZh) return;
    stopAllSpeech();
    const utter = new SpeechSynthesisUtterance(textZh);
    utter.lang = "zh-CN";
    utter.rate = rate;
    utter.onstart = () => setSpeaking(true);
    utter.onend = () => setSpeaking(false);
    utter.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(utter);
  };

  if (!supported) {
    return (
      <span
        className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] px-2 py-1 text-xs text-[var(--text-muted)]"
        title="Trình duyệt hiện tại không hỗ trợ đọc tổng hợp"
      >
        <VolumeX className="h-3.5 w-3.5" />
        Chưa hỗ trợ TTS
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={handlePlay}
      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
      title={audioType === "tts" ? "Âm thanh tổng hợp trình duyệt (TTS)" : "Bản thu âm mẫu"}
    >
      <Volume2 className={`h-3.5 w-3.5 ${speaking ? "text-[var(--brand-jade)]" : ""}`} />
      <span>{label}</span>
      <span className="text-[10px] text-[var(--text-muted)]">
        {audioType === "tts" ? "(TTS)" : "(Mẫu)"}
      </span>
    </button>
  );
};

export const PageHeader: React.FC<{
  title: string;
  subtitle: string;
  actions?: React.ReactNode;
}> = ({ title, subtitle, actions }) => (
  <header className="mb-6 flex flex-col gap-3 border-b border-[var(--border-subtle)] pb-4 md:flex-row md:items-end md:justify-between">
    <div>
      <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">{title}</h1>
      <p className="mt-1 text-sm text-[var(--text-secondary)]">{subtitle}</p>
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
  </header>
);
