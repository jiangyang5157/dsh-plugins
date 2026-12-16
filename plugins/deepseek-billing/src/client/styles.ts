export const DOCK_CSS = String.raw`
.dsb-root {
  display: inline-flex;
  align-items: center;
  flex: 0 1 auto;
  max-width: 100%;
  min-width: 0;
  font-family: inherit;
  font-size: calc(var(--dsh-content-font-size-secondary, 13px) - 1px);
  line-height: calc(20px + var(--dsh-content-font-delta-secondary, 0px));
  --dsb-accent-color: var(--dsw-alias-chart-messages, #4d93f8);
}
.dsb-root *,
.dsb-panel,
.dsb-panel * {
  box-sizing: border-box;
}
.dsb-trigger {
  display: inline-flex;
  align-items: center;
  justify-content: flex-start;
  gap: 1px 6px;
  max-width: 100%;
  min-width: 0;
  overflow: hidden;
  padding: 1px 8px;
  border: 0;
  border-radius: var(--dsw-radius-sm, 6px);
  background: transparent;
  color: var(--dsw-alias-label-tertiary, var(--dsw-alias-label-secondary));
  font: inherit;
  line-height: inherit;
  white-space: nowrap;
  cursor: pointer;
  text-align: left;
  --dsb-mode-color: var(--dsw-alias-brand-primary);
}
.dsb-trigger[data-period='peak'],
.dsb-panel[data-period='peak'] {
  --dsb-mode-color: var(--dsw-alias-state-warn-primary);
}
.dsb-trigger[data-period='offPeak'],
.dsb-panel[data-period='offPeak'] {
  --dsb-mode-color: var(--dsw-alias-state-success-primary);
}
.dsb-trigger[data-tone='error'],
.dsb-panel[data-tone='error'] {
  --dsb-mode-color: var(--dsw-alias-state-error-primary);
}
.dsb-trigger[aria-expanded='true'] {
  background: var(--dsw-alias-interactive-bg-hover, transparent);
  color: var(--dsw-alias-label-secondary);
}
.dsb-trigger:focus-visible {
  outline: 2px solid var(--dsw-alias-brand-primary);
  outline-offset: 2px;
}
@media (hover: hover) {
.dsb-trigger:hover {
    background: var(--dsw-alias-interactive-bg-hover, transparent);
    color: var(--dsw-alias-label-secondary);
  }
}
.dsb-mode,
.dsb-balance {
  display: inline-flex;
  gap: 5px;
  min-width: 0;
}
.dsb-mode {
  align-items: center;
  flex: none;
}
.dsb-balance {
  align-items: baseline;
  flex: none;
}
.dsb-dot {
  display: inline-block;
  width: 6px;
  height: 6px;
  border-radius: 999px;
  background: var(--dsb-mode-color);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--dsb-mode-color) 16%, transparent);
  flex: none;
}
.dsb-miniHorizon {
  position: relative;
  display: inline-flex;
  flex: none;
  width: 52px;
  height: 12px;
}
.dsb-miniTrack {
  position: absolute;
  left: 0;
  right: 0;
  top: 50%;
  height: 6px;
  overflow: hidden;
  border-radius: 999px;
  background: color-mix(in srgb, var(--dsw-alias-label-secondary) 12%, transparent);
  transform: translateY(-50%);
}
.dsb-miniPeak {
  position: absolute;
  top: 0;
  bottom: 0;
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 58%, transparent);
}
.dsb-miniNow {
  position: absolute;
  top: 1px;
  bottom: 1px;
  width: 2px;
  border-radius: 999px;
  background: var(--dsw-alias-label-primary);
  transform: translateX(-1px);
  transition: left 500ms ease;
}
.dsb-miniNow::before {
  content: '';
  position: absolute;
  top: -1px;
  left: 50%;
  width: 4px;
  height: 4px;
  border-radius: 999px;
  background: var(--dsw-alias-label-primary);
  transform: translateX(-50%);
}
.dsb-modeLabel {
  color: var(--dsb-mode-color);
  font-weight: 600;
}
.dsb-count {
  font-variant-numeric: tabular-nums;
}
.dsb-sep {
  align-self: center;
  flex: none;
  width: 1px;
  height: 10px;
  background: var(--dsw-alias-border-l1);
  opacity: 0.9;
}
.dsb-middot {
  color: var(--dsw-alias-label-secondary);
  opacity: 0.55;
}
.dsb-freshFlag {
  color: var(--dsw-alias-state-warn-primary);
  font-size: 0.92em;
  font-weight: 500;
}
.dsb-balanceValue {
  color: var(--dsw-alias-label-primary);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
.dsb-stale {
  opacity: 0.66;
}
.dsb-chevron {
  display: inline-flex;
  align-items: center;
  flex: none;
  color: var(--dsw-alias-label-secondary);
  transition: transform 160ms ease;
}
.dsb-trigger[aria-expanded='true'] .dsb-chevron {
  transform: rotate(180deg);
}
.dsb-panel {
  position: fixed;
  z-index: 1100;
  display: block;
  margin: 0;
  padding: 16px;
  min-width: 0;
  overflow-x: hidden;
  overflow-y: auto;
  overscroll-behavior: contain;
  border: 0;
  border-radius: var(--dsw-radius-lg, 12px);
  background: var(--dsw-specific-menu, var(--dsw-alias-bg-overlay));
  box-shadow: var(--dsw-elevation-prominent);
  backdrop-filter: var(--dsw-menu-backdrop-filter);
  --dsw-elevation-stroke-color: var(--dsw-alias-border-l1);
  color: var(--dsw-alias-label-secondary, var(--dsw-alias-label-primary));
  font-family: inherit;
  font-size: 12px;
  line-height: 18px;
  cursor: default;
  animation: dsb-panel-in 140ms ease-out;
  --dsb-accent-color: var(--dsw-alias-chart-messages, #4d93f8);
  --dsb-mode-color: var(--dsw-alias-brand-primary);
  --dsb-fresh-color: var(--dsw-alias-label-secondary);
  --dsh-scrollbar-thumb: var(--dsw-alias-scrollbar-bg-l2);
  --dsh-scrollbar-thumb-hover: var(--dsw-alias-scrollbar-hover-l2);
}
.dsb-panel:focus {
  outline: none;
}
.dsb-panel[data-placement='above'] {
  transform-origin: bottom left;
}
.dsb-panel[data-placement='below'] {
  transform-origin: top left;
}
.dsb-panelHeader {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px 12px;
}
.dsb-titleGroup {
  min-width: 0;
}
.dsb-overline {
  color: var(--dsw-alias-label-secondary);
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.13em;
  line-height: 15px;
}
.dsb-title {
  margin: 1px 0 0;
  color: var(--dsw-alias-label-primary);
  font-size: 14px;
  font-weight: 600;
  letter-spacing: -0.01em;
  line-height: 20px;
}
.dsb-headerActions {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  flex: none;
}
.dsb-freshness {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  flex: none;
  margin-right: 2px;
  padding: 1px 7px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--dsb-fresh-color) 11%, var(--dsw-alias-bg-layer-2));
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  line-height: 18px;
  white-space: nowrap;
}
.dsb-freshness[data-tone='live'] {
  --dsb-fresh-color: var(--dsw-alias-state-success-primary);
}
.dsb-freshness[data-tone='updating'] {
  --dsb-fresh-color: var(--dsb-accent-color);
}
.dsb-freshness[data-tone='bundled'],
.dsb-freshness[data-tone='stale'] {
  --dsb-fresh-color: var(--dsw-alias-state-warn-primary);
}
.dsb-freshness[data-tone='error'] {
  --dsb-fresh-color: var(--dsw-alias-state-error-primary);
}
.dsb-freshAge {
  opacity: 0.78;
}
.dsb-freshDot {
  width: 5px;
  height: 5px;
  border-radius: 999px;
  background: var(--dsb-fresh-color);
  flex: none;
}
.dsb-iconButton {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  padding: 0;
  border: 0;
  border-radius: var(--dsw-radius-sm, 6px);
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  cursor: pointer;
  flex: none;
}
.dsb-iconButton:hover {
  background: var(--dsw-alias-interactive-bg-hover, transparent);
  color: var(--dsw-alias-label-primary);
}
.dsb-iconButton:focus-visible {
  outline: 2px solid var(--dsw-alias-brand-primary);
  outline-offset: 1px;
}
.dsb-iconButton:disabled {
  cursor: default;
  opacity: 0.55;
}
.dsb-iconButton[aria-disabled='true'] {
  cursor: default;
  opacity: 0.55;
}
.dsb-spin {
  animation: dsb-spin 900ms linear infinite;
  transform-origin: center;
}
.dsb-periodBlock {
  margin-top: 12px;
}
.dsb-modeHero {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}
.dsb-modeOrb {
  display: grid;
  place-items: center;
  flex: none;
  width: 18px;
  height: 18px;
}
.dsb-modeOrb::before {
  content: '';
  width: 8px;
  height: 8px;
  border-radius: 999px;
  background: var(--dsb-mode-color);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--dsb-mode-color) 15%, transparent);
}
.dsb-modeText {
  min-width: 0;
}
.dsb-modeLine {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
}
.dsb-modeHeadline {
  color: var(--dsb-mode-color);
  font-size: 14px;
  font-weight: 600;
  line-height: 20px;
}
.dsb-modeCountdown {
  margin-top: 1px;
  color: var(--dsw-alias-label-secondary);
  font-size: 11.5px;
  line-height: 17px;
  font-variant-numeric: tabular-nums;
}
.dsb-rule {
  margin: 8px 0 0;
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  line-height: 16px;
}
.dsb-horizonHead {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 4px 8px;
  margin-top: 12px;
  color: var(--dsw-alias-label-secondary);
  font-size: 10.5px;
  line-height: 16px;
}
.dsb-horizon {
  position: relative;
  height: 18px;
  margin-top: 6px;
}
.dsb-horizonTrack {
  position: absolute;
  left: 0;
  right: 0;
  top: 4px;
  height: 8px;
  overflow: hidden;
  border-radius: 999px;
  background: color-mix(in srgb, var(--dsw-alias-label-secondary) 10%, transparent);
}
.dsb-horizonPeak {
  position: absolute;
  top: 0;
  bottom: 0;
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 35%, transparent);
}
.dsb-horizonNow {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 2px;
  border-radius: 999px;
  background: var(--dsw-alias-label-primary);
  transform: translateX(-1px);
  transition: left 500ms ease;
}
.dsb-horizonNow::before {
  content: '';
  position: absolute;
  top: 0;
  left: 50%;
  width: 5px;
  height: 5px;
  border-radius: 999px;
  background: var(--dsw-alias-label-primary);
  transform: translateX(-50%);
}
.dsb-horizonTicks {
  display: flex;
  justify-content: space-between;
  margin-top: 1px;
  color: var(--dsw-alias-label-secondary);
  font-size: 10px;
  line-height: 14px;
  opacity: 0.8;
  font-variant-numeric: tabular-nums;
}
.dsb-note {
  margin: 6px 0 0;
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  line-height: 16px;
}
.dsb-errorText {
  color: var(--dsw-alias-state-error-primary);
}
.dsb-warnText {
  color: var(--dsw-alias-state-warn-primary);
}
.dsb-section {
  margin-top: 14px;
  padding-top: 14px;
  border-top: 1px solid var(--dsw-alias-border-l1);
}
.dsb-sectionHead {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 6px 10px;
  margin-bottom: 8px;
}
.dsb-sectionTitle {
  margin: 0;
  color: var(--dsw-alias-label-secondary);
  font-size: 11.5px;
  font-weight: 600;
  letter-spacing: 0.025em;
  line-height: 17px;
}
.dsb-sectionTitleGroup {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 3px 8px;
  min-width: 0;
}
.dsb-sectionMeta {
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  line-height: 16px;
  font-variant-numeric: tabular-nums;
  text-align: left;
  overflow-wrap: anywhere;
}
.dsb-sessionLine {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px 8px;
  min-width: 0;
}
.dsb-sessionValue {
  min-width: 0;
  color: var(--dsw-alias-label-primary);
  font-weight: 500;
  overflow-wrap: anywhere;
}
.dsb-sessionMeta {
  color: var(--dsw-alias-label-secondary);
  font-size: 11.5px;
}
.dsb-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex: none;
  padding: 1px 6px;
  border-radius: 999px;
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  line-height: 17px;
  white-space: nowrap;
}
.dsb-chip[data-tone='accent'] {
  color: var(--dsb-accent-color);
  background: color-mix(in srgb, var(--dsb-accent-color) 11%, transparent);
}
.dsb-chip[data-tone='success'] {
  color: var(--dsw-alias-state-success-primary);
  background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 11%, transparent);
}
.dsb-chip[data-tone='warn'] {
  color: var(--dsw-alias-state-warn-primary);
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 11%, transparent);
}
.dsb-chip[data-tone='error'] {
  color: var(--dsw-alias-state-error-primary);
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 11%, transparent);
}
.dsb-segment {
  display: inline-flex;
  gap: 2px;
  padding: 2px;
  border-radius: 8px;
  background: var(--dsw-alias-bg-layer-2);
  flex: none;
}
.dsb-segmentButton {
  min-height: 24px;
  padding: 0 8px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font-family: inherit;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.03em;
  line-height: 24px;
  cursor: pointer;
}
.dsb-segmentButton[aria-pressed='true'] {
  background: var(--dsw-alias-bg-overlay);
  color: var(--dsw-alias-label-primary);
  box-shadow: 0 0 0 1px var(--dsw-alias-border-l1);
}
.dsb-segmentButton:focus-visible {
  outline: 2px solid var(--dsw-alias-brand-primary);
  outline-offset: 1px;
}
.dsb-unitHint {
  margin: -3px 0 7px;
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  line-height: 16px;
}
.dsb-tableWrap {
  margin: 0 -5px;
  padding: 0 5px;
  overflow-x: auto;
}
.dsb-table {
  width: 100%;
  min-width: 340px;
  border-collapse: collapse;
  color: var(--dsw-alias-label-secondary);
  font-size: 11.5px;
  line-height: 17px;
  font-variant-numeric: tabular-nums;
}
.dsb-table th,
.dsb-table td {
  padding: 4px 4px;
  text-align: left;
  vertical-align: top;
}
.dsb-table thead th {
  padding-top: 0;
  padding-bottom: 5px;
  color: var(--dsw-alias-label-secondary);
  font-size: 10.5px;
  font-weight: 600;
  line-height: 14px;
  white-space: normal;
}
.dsb-colModel {
  min-width: 108px;
}
.dsb-table .dsb-colRail {
  width: 7px;
  padding-left: 0;
  padding-right: 0;
}
.dsb-colPeriod {
  width: 50px;
}
.dsb-colNumber {
  text-align: right;
  white-space: nowrap;
}
.dsb-table thead .dsb-colNumber {
  text-align: right;
}
.dsb-dataRow {
  transition: background-color 120ms ease;
}
.dsb-dataRow[data-active='true'] {
  background: color-mix(in srgb, var(--dsb-mode-color) 8%, transparent);
}
.dsb-table .dsb-rowRail {
  position: relative;
  width: 7px;
  padding: 0;
}
.dsb-rowRail::before {
  content: '';
  position: absolute;
  left: 0;
  top: 4px;
  bottom: 4px;
  width: 2px;
  border-radius: 999px;
  background: transparent;
}
.dsb-dataRow[data-active='true'] .dsb-rowRail::before {
  background: var(--dsb-mode-color);
}
.dsb-table .dsb-groupGap td {
  height: 8px;
  padding: 0;
  border: 0;
  line-height: 0;
}
.dsb-modelName {
  display: block;
  color: var(--dsw-alias-label-primary);
  font-weight: 600;
  line-height: 16px;
  overflow-wrap: anywhere;
}
.dsb-modelMeta {
  display: block;
  margin-top: 1px;
  color: var(--dsw-alias-label-secondary);
  font-size: 10.5px;
  line-height: 14px;
  overflow-wrap: anywhere;
}
.dsb-currentTag {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  margin-top: 4px;
  padding: 0 5px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--dsb-accent-color) 11%, transparent);
  color: var(--dsb-accent-color);
  font-size: 10px;
  line-height: 16px;
  white-space: nowrap;
}
.dsb-periodCell {
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  white-space: nowrap;
}
.dsb-dataRow[data-active='true'] .dsb-periodCell {
  color: var(--dsw-alias-label-primary);
  font-weight: 600;
}
.dsb-priceCell {
  color: var(--dsb-active-price-color, var(--dsw-alias-label-secondary));
  text-align: right;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.dsb-dataRow[data-active='true'] .dsb-priceCell {
  --dsb-active-price-color: var(--dsw-alias-label-primary);
}
.dsb-priceUnavailable {
  color: var(--dsw-alias-label-secondary);
  text-align: right;
  white-space: nowrap;
}
.dsb-wallet {
  margin-top: 9px;
}
.dsb-wallet:first-child {
  margin-top: 0;
}
.dsb-walletHead {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
}
.dsb-walletLabel {
  color: var(--dsw-alias-label-secondary);
  font-size: 10.5px;
  letter-spacing: 0.03em;
}
.dsb-walletAmount {
  color: var(--dsw-alias-label-primary);
  font-size: 21px;
  font-weight: 600;
  letter-spacing: -0.015em;
  line-height: 27px;
  font-variant-numeric: tabular-nums;
}
.dsb-walletBar {
  display: flex;
  height: 5px;
  margin-top: 4px;
  overflow: hidden;
  border-radius: 999px;
  background: var(--dsw-alias-bg-layer-2);
  gap: 1px;
}
.dsb-walletTopped {
  background: var(--dsw-alias-chart-messages, var(--dsb-accent-color));
}
.dsb-walletGranted {
  background: var(--dsw-alias-state-success-primary, #22c55e);
}
.dsb-walletLegend {
  display: flex;
  flex-wrap: wrap;
  gap: 3px 12px;
  margin-top: 5px;
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  line-height: 16px;
  font-variant-numeric: tabular-nums;
}
.dsb-legendItem {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.dsb-legendItem[data-kind='toppedUp'] {
  color: var(--dsb-accent-color);
}
.dsb-legendItem[data-kind='granted'] {
  color: var(--dsw-alias-state-success-primary, #22c55e);
}
.dsb-swatch {
  display: inline-block;
  width: 6px;
  height: 6px;
  border-radius: 2px;
  flex: none;
}
.dsb-swatch[data-kind='toppedUp'] {
  background: var(--dsw-alias-chart-messages, var(--dsb-accent-color));
}
.dsb-swatch[data-kind='granted'] {
  background: var(--dsw-alias-state-success-primary, #22c55e);
}
.dsb-stateCard {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 8px 10px;
  border-radius: var(--dsw-radius-sm, 6px);
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  line-height: 18px;
}
.dsb-stateTitle {
  color: var(--dsw-alias-label-primary);
  font-weight: 500;
}
.dsb-skeleton {
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding: 2px 0;
}
.dsb-skeletonBar {
  height: 9px;
  border-radius: 4px;
  background: var(--dsw-alias-bg-layer-2);
  animation: dsb-pulse 1.5s ease-in-out infinite;
}
.dsb-footer {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-top: 13px;
  padding-top: 10px;
  border-top: 1px solid var(--dsw-alias-border-l1);
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  line-height: 16px;
}
.dsb-sourceLink {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--dsb-accent-color);
  font-size: 11px;
  line-height: 16px;
  text-decoration: none;
  white-space: nowrap;
}
.dsb-sourceLink:hover {
  text-decoration: underline;
}
.dsb-sourceLink:focus-visible {
  outline: 2px solid var(--dsb-accent-color);
  outline-offset: 2px;
  border-radius: 3px;
}
.dsb-cadence {
  opacity: 0.85;
}
.dsb-srOnly {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
@keyframes dsb-spin {
  to {
    transform: rotate(360deg);
  }
}
@keyframes dsb-panel-in {
  from {
    opacity: 0;
    translate: 0 3px;
  }
  to {
    opacity: 1;
    translate: 0 0;
  }
}
@keyframes dsb-pulse {
  0%,
  100% {
    opacity: 0.55;
  }
  50% {
    opacity: 0.95;
  }
}
@media (max-width: 760px) {
  .dsb-sep {
    display: none;
  }
}
@media (prefers-reduced-motion: reduce) {
  .dsb-panel,
  .dsb-skeletonBar,
  .dsb-spin {
    animation: none;
  }
  .dsb-chevron,
  .dsb-dataRow,
  .dsb-horizonNow,
  .dsb-miniNow {
    transition: none;
  }
}
`
