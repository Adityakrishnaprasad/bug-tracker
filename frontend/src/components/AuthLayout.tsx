import type { ReactNode } from "react";
import Logo from "./Logo";

const tickets = [
  { id: "BUG-142", title: "Save button does nothing on mobile", level: "High", cls: "high" },
  { id: "BUG-138", title: "Report PDF misses the last page", level: "Medium", cls: "med" },
  { id: "BUG-131", title: "Typo on the pricing page", level: "Low", cls: "low" },
];

type Props = {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
};

// Split screen: art on the left (desktop only), form on the right
export default function AuthLayout({ title, subtitle, children, footer }: Props) {
  return (
    <div className="auth">
      <aside className="auth-art" aria-hidden="true">
        <Logo />
        <div>
          <h2>Every bug has an owner.</h2>
          <p className="art-sub">Report it, assign it, watch it close.</p>
          <div className="ticket-stack">
            {tickets.map((t) => (
              <div className="ticket" key={t.id}>
                <span className="ticket-id">{t.id}</span>
                <span className="ticket-title">{t.title}</span>
                <span className={`chip chip-${t.cls}`}>{t.level}</span>
              </div>
            ))}
          </div>
        </div>
        <span className="art-foot">Made for learning, built step by step</span>
      </aside>

      <main className="auth-main">
        <div className="auth-card">
          <div className="mobile-logo">
            <Logo size={32} />
          </div>
          <h1>{title}</h1>
          <p className="muted">{subtitle}</p>
          {children}
          {footer && <p className="auth-footer">{footer}</p>}
        </div>
      </main>
    </div>
  );
}
