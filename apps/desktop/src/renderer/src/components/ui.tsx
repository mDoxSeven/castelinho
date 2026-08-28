import type {
  ButtonHTMLAttributes,
  HTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  TextareaHTMLAttributes,
} from "react";
import LogoCastelinho from "./LogoCastelinho";

/**
 * Kit de UI compartilhado — mantém o app "componentes próprios, sem design
 * system pesado" (seção 3), só que consistente entre telas em vez de cada
 * uma reinventar a mesma sopa de classes Tailwind.
 */

type ButtonVariant = "primary" | "secondary" | "neutral" | "ghost" | "ghost-dark" | "danger" | "link";
type ButtonSize = "sm" | "md" | "lg";

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-castelinho-vermelho text-white shadow-sm hover:bg-castelinho-vermelho-escuro focus-visible:ring-castelinho-vermelho/40",
  secondary:
    "bg-castelinho-verde text-white shadow-sm hover:bg-castelinho-verde-escuro focus-visible:ring-castelinho-verde/40",
  neutral: "bg-neutral-800 text-white shadow-sm hover:bg-neutral-900 focus-visible:ring-neutral-500/40",
  ghost: "bg-neutral-100 text-neutral-700 hover:bg-neutral-200 focus-visible:ring-neutral-400/40",
  "ghost-dark": "bg-white/10 text-white backdrop-blur-sm hover:bg-white/20 focus-visible:ring-white/40",
  danger: "bg-red-600 text-white shadow-sm hover:bg-red-700 focus-visible:ring-red-500/40",
  link: "text-castelinho-vermelho hover:text-castelinho-vermelho-escuro focus-visible:ring-castelinho-vermelho/30",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "h-9 px-3 text-xs",
  md: "h-11 px-5 text-sm",
  lg: "h-12 px-6 text-base",
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

export function Button({
  variant = "primary",
  size = "md",
  className = "",
  type = "button",
  ...props
}: ButtonProps): JSX.Element {
  const shape = variant === "link" ? "" : "rounded-xl font-semibold";
  const padding = variant === "link" ? "" : SIZE_CLASSES[size];
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-2 whitespace-nowrap transition focus-visible:outline-none focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-50 ${shape} ${padding} ${VARIANT_CLASSES[variant]} ${className}`}
      {...props}
    />
  );
}

export function Card({ className = "", ...props }: HTMLAttributes<HTMLDivElement>): JSX.Element {
  return (
    <div
      className={`rounded-2xl bg-white p-5 shadow-sm ring-1 ring-neutral-900/[0.04] ${className}`}
      {...props}
    />
  );
}

export function SectionTitle({
  children,
  hint,
  action,
}: {
  children: ReactNode;
  hint?: ReactNode;
  action?: ReactNode;
}): JSX.Element {
  return (
    <div className="mb-4 flex items-start justify-between gap-3">
      <div>
        <h2 className="text-base font-bold tracking-tight text-neutral-800">{children}</h2>
        {hint && <p className="mt-0.5 text-xs leading-relaxed text-neutral-500">{hint}</p>}
      </div>
      {action}
    </div>
  );
}

const INPUT_BASE =
  "w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm text-neutral-800 transition placeholder:text-neutral-400 focus:border-castelinho-vermelho focus:outline-none focus:ring-2 focus:ring-castelinho-vermelho/15";

export function TextInput({ className = "", ...props }: InputHTMLAttributes<HTMLInputElement>): JSX.Element {
  return <input className={`h-11 ${INPUT_BASE} ${className}`} {...props} />;
}

export function TextArea({
  className = "",
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement>): JSX.Element {
  return <textarea className={`${INPUT_BASE} py-2 ${className}`} {...props} />;
}

export function Select({
  className = "",
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement>): JSX.Element {
  return (
    <select className={`h-11 ${INPUT_BASE} ${className}`} {...props}>
      {children}
    </select>
  );
}

export function Field({
  label,
  className = "",
  children,
}: {
  label: ReactNode;
  className?: string;
  children: ReactNode;
}): JSX.Element {
  return (
    <label className={`block text-xs font-semibold text-neutral-600 ${className}`}>
      <span className="mb-1.5 block">{label}</span>
      {children}
    </label>
  );
}

type BannerTone = "error" | "success" | "warning";

const BANNER_CLASSES: Record<BannerTone, string> = {
  error: "bg-red-50 text-red-700 ring-1 ring-inset ring-red-100",
  success: "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-100",
  warning: "bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-100",
};

export function Banner({
  tone = "error",
  className = "",
  children,
}: {
  tone?: BannerTone;
  className?: string;
  children: ReactNode;
}): JSX.Element {
  return (
    <p
      className={`rounded-xl px-4 py-2.5 text-sm ${BANNER_CLASSES[tone]} ${className}`}
      role={tone === "error" ? "alert" : undefined}
    >
      {children}
    </p>
  );
}

type BadgeTone = "neutral" | "danger" | "success" | "warning" | "info";

const BADGE_CLASSES: Record<BadgeTone, string> = {
  neutral: "bg-neutral-100 text-neutral-600",
  danger: "bg-red-100 text-red-700",
  success: "bg-emerald-100 text-emerald-700",
  warning: "bg-amber-100 text-amber-700",
  info: "bg-sky-100 text-sky-700",
};

export function Badge({ tone = "neutral", children }: { tone?: BadgeTone; children: ReactNode }): JSX.Element {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold ${BADGE_CLASSES[tone]}`}>
      {children}
    </span>
  );
}

export function EmptyState({ children }: { children: ReactNode }): JSX.Element {
  return <p className="rounded-xl border border-dashed border-neutral-300 px-4 py-6 text-center text-sm text-neutral-500">{children}</p>;
}

export function PageHeader({
  title,
  subtitle,
  onVoltar,
  voltarLabel = "← Voltar",
  right,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  onVoltar?: () => void;
  voltarLabel?: string;
  right?: ReactNode;
}): JSX.Element {
  return (
    <header className="flex items-center justify-between gap-4 bg-castelinho-vermelho px-6 py-4 text-white shadow-sm">
      <div className="flex items-center gap-4">
        {onVoltar && (
          <Button variant="ghost-dark" onClick={onVoltar}>
            {voltarLabel}
          </Button>
        )}
        <LogoCastelinho className="h-10 w-10 object-contain" />
        <div>
          <h1 className="text-lg font-bold leading-tight">{title}</h1>
          {subtitle && <p className="text-xs text-castelinho-creme">{subtitle}</p>}
        </div>
      </div>
      {right}
    </header>
  );
}
