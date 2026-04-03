import {
  UserRound,
  Users,
  Gamepad2,
  ShoppingBag,
  Settings,
} from "lucide-react";
import type { AppShellTab } from "./tabTypes";

type MainFooterProps = {
  active: AppShellTab;
  onChange: (tab: AppShellTab) => void;
};

const ITEMS: { id: AppShellTab; label: string }[] = [
  { id: "profile", label: "Профиль" },
  { id: "friends", label: "Друзья" },
  { id: "play", label: "Играть" },
  { id: "shop", label: "Магазин" },
  { id: "settings", label: "Настройки" },
];

export function MainFooter({ active, onChange }: MainFooterProps) {
  return (
    <nav className="app-shell-footer" aria-label="Разделы приложения">
      {ITEMS.map(({ id, label }) => {
        const isPlay = id === "play";
        const isActive = active === id;
        return (
          <button
            key={id}
            type="button"
            className={[
              "app-shell-footer__btn",
              isActive ? "app-shell-footer__btn--active" : "",
              isPlay ? "app-shell-footer__btn--play" : "",
            ]
              .filter(Boolean)
              .join(" ")}
            aria-current={isActive ? "page" : undefined}
            onClick={() => onChange(id)}
          >
            {id === "profile" && <UserRound className="app-shell-footer__icon" aria-hidden />}
            {id === "friends" && <Users className="app-shell-footer__icon" aria-hidden />}
            {id === "play" && <Gamepad2 className="app-shell-footer__icon" aria-hidden />}
            {id === "shop" && <ShoppingBag className="app-shell-footer__icon" aria-hidden />}
            {id === "settings" && <Settings className="app-shell-footer__icon" aria-hidden />}
            <span className="app-shell-footer__label">{label}</span>
          </button>
        );
      })}
    </nav>
  );
}
