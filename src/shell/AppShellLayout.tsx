import { useCallback, useState } from "react";
import App from "../App.tsx";
import { AppHeader } from "./AppHeader";
import { MainFooter } from "./MainFooter";
import type { AppShellTab } from "./tabTypes";
import "./app-shell.css";

function TabPlaceholder({ title }: { title: string }) {
  return (
    <div className="app-shell-placeholder">
      <p className="app-shell-placeholder__title">{title}</p>
      <p className="app-shell-placeholder__hint">Раздел подключим на следующем шаге.</p>
    </div>
  );
}

export function AppShellLayout() {
  const [tab, setTab] = useState<AppShellTab>("play");

  const main = useCallback(() => {
    switch (tab) {
      case "play":
        return <App />;
      case "profile":
        return <TabPlaceholder title="Профиль" />;
      case "friends":
        return <TabPlaceholder title="Друзья и лента" />;
      case "shop":
        return <TabPlaceholder title="Магазин" />;
      case "settings":
        return <TabPlaceholder title="Настройки" />;
      default:
        return <App />;
    }
  }, [tab]);

  return (
    <div className="app-shell-root">
      <AppHeader />
      <main className="app-shell-main">{main()}</main>
      <MainFooter active={tab} onChange={setTab} />
    </div>
  );
}
