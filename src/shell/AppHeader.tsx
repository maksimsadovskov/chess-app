import { Flame, Star, Coins, Trophy } from "lucide-react";

type AppHeaderProps = {
  streakDays?: number;
  stars?: number;
  coins?: number;
  cups?: number;
};

/**
 * Верхняя полоса мета-прогресса. Значения пока заглушки — позже подключить к API / стору.
 */
export function AppHeader({
  streakDays = 1,
  stars = 0,
  coins = 0,
  cups = 0,
}: AppHeaderProps) {
  return (
    <header className="app-shell-header" role="banner">
      <div className="app-shell-header__slot" title="Дни подряд">
        <Flame className="app-shell-header__icon app-shell-header__icon--fire" aria-hidden />
        <span className="app-shell-header__val">{streakDays}</span>
      </div>
      <div className="app-shell-header__slot" title="Звёзды">
        <Star className="app-shell-header__icon app-shell-header__icon--star" aria-hidden />
        <span className="app-shell-header__val">{stars}</span>
      </div>
      <div className="app-shell-header__slot" title="Монеты">
        <Coins className="app-shell-header__icon app-shell-header__icon--coin" aria-hidden />
        <span className="app-shell-header__val">{coins}</span>
      </div>
      <div className="app-shell-header__slot" title="Кубки">
        <Trophy className="app-shell-header__icon app-shell-header__icon--cup" aria-hidden />
        <span className="app-shell-header__val">{cups}</span>
      </div>
    </header>
  );
}
