@use './shell-base';
@use './topbar';
@use './breakpoints' as bp;
@use './mixins';

// 复用 Mistora 的底色、玻璃面板和明暗变量，把双栏布局改为单栏。
.mistora-shell.orders-shell {
  display: block;
}

.orders-frame {
  width: 100%;
  max-width: 1280px;
  margin-inline: auto;
}

.mistora-topbar.orders-topbar {
  padding: 10px 14px;
}

.orders-brand-group {
  @include mixins.centered-row(14px);
  min-width: 0;
}

.orders-brand {
  display: inline-flex;
  align-items: center;
  gap: 11px;
  min-width: 0;
  border-radius: 11px;
  color: var(--ms-ink);
  text-decoration: none;

  img {
    display: block;
    flex: none;
    filter: drop-shadow(0 5px 8px #5365ce29);
  }

  &:hover {
    color: var(--ms-action);
  }
}

.orders-brand-title {
  overflow: hidden;
  font-size: 18px;
  font-weight: 680;
  line-height: 1.3;
  letter-spacing: -.02em;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.orders-divider {
  flex: none;
  width: 1px;
  height: 20px;
  background: var(--ms-line);
}

.orders-current {
  flex: none;
  padding: 4px 11px;
  border: 1px solid color-mix(in srgb, var(--ms-accent) 16%, transparent);
  border-radius: 99px;
  background: var(--ms-active);
  color: var(--ms-action);
  font-size: 12px;
  font-weight: 650;
  white-space: nowrap;
}

.orders-theme-toggle {
  @include mixins.centered-row(7px);
  flex: none;
  height: 36px;
  padding: 0 13px 0 11px;
  border: 1px solid var(--ms-line);
  border-radius: 11px;
  background: var(--ms-soft);
  color: var(--ms-muted);
  cursor: pointer;
  transition: color .18s, background .18s, border-color .18s;

  svg {
    width: 16px;
    height: 16px;
    stroke-width: 1.9;
  }

  span {
    font-size: 13px;
    font-weight: 600;
    white-space: nowrap;
  }

  &:hover {
    border-color: color-mix(in srgb, var(--ms-accent) 28%, transparent);
    background: var(--ms-active);
    color: var(--ms-action);
  }
}

.orders-shell .mistora-page {
  padding: 30px 6px 24px;
}

@media (max-width: bp.$shell-mobile-max) {
  .mistora-shell.orders-shell {
    --ms-gap: 11px;
  }

  .mistora-topbar.orders-topbar {
    min-height: 56px;
    padding: 8px 10px;
  }

  .orders-shell .mistora-page {
    padding: 22px 2px 12px;
  }
}

@media (max-width: bp.$shell-narrow-max) {
  .orders-divider,
  .orders-current,
  .orders-theme-toggle span {
    display: none;
  }

  .orders-brand-title {
    font-size: 16px;
  }

  .orders-theme-toggle {
    justify-content: center;
    width: 36px;
    padding: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .mistora-shell *,
  .mistora-shell *::before,
  .mistora-shell *::after {
    animation-duration: .01ms !important;
    transition-duration: .01ms !important;
  }
}
