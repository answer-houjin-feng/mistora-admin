<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Check, Download, Layers3, Moon, Palette, RotateCcw, Sun, WandSparkles } from '@lucide/vue'
import { Button as AButton, Slider as ASlider, Switch as ASwitch } from 'ant-design-vue'
import { GlassCard } from '@mistora/ui'
import { useThemeStore } from '@/stores/theme'
import { downloadFile } from '@/utils/export'
import PageHeading from '../shared/PageHeading.vue'

const theme = useThemeStore()
const modeOptions = [
  { value: 'light', label: '浅色', icon: Sun },
  { value: 'dark', label: '深色', icon: Moon },
] as const
const accents = [
  { name: '鸢尾蓝', value: '#315FD9' },
  { name: '夜空紫', value: '#986BE8' },
  { name: '湖水青', value: '#168C9A' },
  { name: '苔绿', value: '#348465' },
  { name: '余晖橙', value: '#BE613B' },
]
const feedback = ref('')
const accentError = ref('')
const accentInput = ref(theme.config.accent.toUpperCase())
const opacityPercent = computed(() => Math.round(theme.config.opacity * 100))
const previewVars = computed(() => ({
  '--preview-accent': theme.config.accent,
  '--preview-blur': `${theme.config.glass ? theme.config.blur : 0}px`,
  '--preview-opacity': `${theme.config.glass ? opacityPercent.value : 100}%`,
}))
watch(() => theme.config.accent, value => { accentInput.value = value.toUpperCase() })

function selectAccent(value: string) {
  accentInput.value = value.toUpperCase()
  accentError.value = ''
  theme.update({ accent: accentInput.value })
}

function updateAccentInput(event: Event) {
  const input = event.target as HTMLInputElement
  accentInput.value = input.value
  accentError.value = ''
  if (/^#[\da-f]{6}$/i.test(input.value.trim())) selectAccent(input.value.trim())
}

function validateAccentInput() {
  if (!/^#[\da-f]{6}$/i.test(accentInput.value.trim())) accentError.value = '请输入 # 开头的六位颜色值，例如 #6D7DF8。'
}

function updateBlur(value: number | number[]) {
  if (typeof value === 'number') theme.update({ blur: value })
}

function updateOpacity(value: number | number[]) {
  if (typeof value === 'number') theme.update({ opacity: value / 100 })
}

function resetTheme() {
  theme.reset()
  accentInput.value = theme.config.accent.toUpperCase()
  accentError.value = ''
  feedback.value = '已恢复默认外观。'
}

function downloadTheme() {
  try {
    const blob = new Blob([JSON.stringify({ ...theme.config }, null, 2)], { type: 'application/json;charset=utf-8' })
    downloadFile(blob, 'mistora-theme.json')
    feedback.value = '已提交主题文件下载。'
  } catch {
    feedback.value = '主题未能导出，请重试。'
  }
}
</script>

<template>
  <section class="workspace-page">
    <PageHeading section="个性化" title="外观设置" description="调整整个工作区的颜色与玻璃质感。更改会立即生效。">
      <template #actions>
        <a-button @click="resetTheme"><span class="button-icon"><RotateCcw />恢复默认</span></a-button>
        <a-button type="primary" @click="downloadTheme"><span class="button-icon"><Download />导出主题</span></a-button>
      </template>
    </PageHeading>

    <div class="appearance-grid">
      <div class="controls">
        <GlassCard class="panel panel-pad">
          <div class="panel-header settings-head">
            <span class="settings-icon"><Palette :size="17" :stroke-width="1.7" /></span>
            <div><h2>主题与颜色</h2><p>选择明暗模式，以及用于突出重点的强调色。</p></div>
          </div>
          <fieldset class="modes">
            <legend class="field-label">颜色模式</legend>
            <button v-for="mode in modeOptions" :key="mode.value" class="mode" type="button" :aria-pressed="theme.config.mode === mode.value" @click="theme.update({ mode: mode.value })">
              <span class="mode-figure" :data-mode="mode.value" aria-hidden="true"><i></i><i></i><i></i></span>
              <span class="mode-text"><component :is="mode.icon" :size="14" />{{ mode.label }}<Check v-if="theme.config.mode === mode.value" :size="14" class="mode-check" /></span>
            </button>
          </fieldset>
          <div class="accent-settings">
            <span class="field-label" id="accent-label">强调色</span>
            <div class="accent-row" aria-labelledby="accent-label" role="group">
              <button v-for="accent in accents" :key="accent.value" class="accent" :style="{ '--swatch': accent.value }" type="button" :title="accent.name" :aria-label="accent.name" :aria-pressed="theme.config.accent.toUpperCase() === accent.value" @click="selectAccent(accent.value)">
                <Check v-if="theme.config.accent.toUpperCase() === accent.value" :size="15" aria-hidden="true" />
              </button>
              <label class="custom-color" title="打开颜色选择器">
                <input type="color" :value="theme.config.accent" aria-label="自定义强调色" @input="selectAccent(($event.target as HTMLInputElement).value)" />
              </label>
              <input class="hex-input" aria-label="强调色十六进制值" :aria-invalid="Boolean(accentError)" maxlength="7" :value="accentInput" spellcheck="false" @input="updateAccentInput" @blur="validateAccentInput" @keydown.enter.prevent="validateAccentInput" />
            </div>
            <p v-if="accentError" class="accent-error" role="alert">{{ accentError }}</p>
          </div>
        </GlassCard>
        <GlassCard class="panel panel-pad">
          <div class="panel-header settings-head">
            <span class="settings-icon"><Layers3 :size="17" :stroke-width="1.7" /></span>
            <div><h2>玻璃质感</h2><p>控制内容卡片背景的模糊与不透明度。</p></div>
            <a-switch class="glass-toggle" aria-label="磨砂玻璃" :checked="theme.config.glass" @update:checked="theme.update({ glass: $event === true })" />
          </div>
          <div class="sliders">
            <div class="slider">
              <span>背景模糊</span><output for="settings-blur">{{ theme.config.blur }} px</output>
              <a-slider id="settings-blur" aria-label-for-handle="背景模糊" :value="theme.config.blur" :min="0" :max="36" :disabled="!theme.config.glass" @update:value="updateBlur" />
            </div>
            <div class="slider">
              <span>不透明度</span><output for="settings-opacity">{{ opacityPercent }}%</output>
              <a-slider id="settings-opacity" aria-label-for-handle="不透明度" :value="opacityPercent" :min="40" :max="100" :disabled="!theme.config.glass" @update:value="updateOpacity" />
            </div>
          </div>
        </GlassCard>
      </div>

      <GlassCard class="panel panel-pad preview">
        <div class="panel-header">
          <div><h2>实时预览</h2><p>在示例里查看当前设置的组合效果。</p></div>
          <WandSparkles class="preview-icon" :size="17" :stroke-width="1.7" />
        </div>
        <div class="preview-scene" :data-mode="theme.config.mode" :style="previewVars" aria-hidden="true">
          <div class="preview-window">
            <div class="preview-bar"><i></i><i></i><i></i><span>Mistora</span></div>
            <div class="preview-body">
              <div class="preview-title">概览</div>
              <div class="preview-stats">
                <div><small>本周进度</small><strong>72%</strong></div>
                <div class="preview-chart">
                  <i v-for="height in [35, 50, 41, 65, 58, 79, 92]" :key="height" :style="{ height: `${height}%` }"></i>
                </div>
              </div>
              <div class="preview-line"><i></i><span></span></div>
            </div>
          </div>
        </div>
        <div class="preview-summary">
          <span><i :style="{ background: theme.config.accent }"></i>{{ accentInput.toUpperCase() === theme.config.accent.toUpperCase() ? accentInput : theme.config.accent }}</span>
          <span>{{ theme.config.mode === 'light' ? '浅色' : '深色' }} · {{ theme.config.glass ? '磨砂玻璃' : '实色卡片' }}</span>
        </div>
        <p class="settings-feedback" aria-live="polite">{{ feedback }}</p>
      </GlassCard>
    </div>
  </section>
</template>

<style scoped lang="scss" src="../shared/pages.scss"></style>
<style scoped lang="scss">
@use '../../styles/breakpoints' as bp;
@use '../../styles/mixins';

.appearance-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.14fr) minmax(0, 1fr);
  gap: 14px;
  align-items: start;
}

.controls {
  display: grid;
  gap: 14px;
  min-width: 0;
}

.settings-head {
  justify-content: flex-start;
  flex-wrap: nowrap;
  align-items: flex-start;
  gap: 10px;
}

.settings-icon {
  display: grid;
  place-items: center;
  flex: none;
  width: 34px;
  height: 34px;
  border-radius: 10px;
  background: color-mix(in srgb, var(--mist-accent) 13%, transparent);
  color: var(--mist-accent);
}

.modes {
  border: 0;
  margin: 18px 0 0;
  padding: 0;
  min-width: 0;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 9px;

  legend {
    padding: 0;
  }
}

.mode {
  display: grid;
  gap: 6px;
  min-width: 0;
  text-align: left;
  padding: 6px;
  color: var(--mist-text);
  background: var(--mist-soft);
  border: 1px solid var(--mist-border);
  border-radius: 12px;
  cursor: pointer;
  transition: border-color .2s ease, background .2s ease;

  &:hover,
  &[aria-pressed="true"] {
    border-color: var(--mist-accent);
    background: color-mix(in srgb, var(--mist-accent) 9%, var(--mist-soft));
  }
}

.mode:focus-visible,
.accent:focus-visible,
.hex-input:focus-visible {
  outline: 2px solid var(--mist-accent);
  outline-offset: 2px;
}

.mode-figure {
  display: flex;
  align-items: flex-end;
  justify-content: center;
  gap: 4px;
  overflow: hidden;
  height: 43px;
  border-radius: 8px;
  color: #5d6ac5;
  background: linear-gradient(150deg, #e6eafb, #f9f9ff);

  &[data-mode="dark"] {
    color: #a2a9fe;
    background: linear-gradient(150deg, #272744, #13162a);
  }

  i {
    display: block;
    width: 20%;
    height: 54%;
    border-radius: 5px 5px 0 0;
    background: color-mix(in srgb, currentColor 20%, transparent);
    border: 1px solid color-mix(in srgb, currentColor 36%, transparent);

    &:nth-child(2) {
      height: 73%;
    }

    &:nth-child(3) {
      height: 41%;
    }
  }
}

.mode-text {
  @include mixins.centered-row(5px);
  padding: 0 3px 1px;
  font-size: 12px;
  font-weight: 620;
}

.mode-check {
  color: var(--mist-accent);
  margin-left: auto;
}

.accent-settings {
  margin-top: 16px;
}

.accent-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.accent {
  display: grid;
  place-items: center;
  width: 27px;
  height: 27px;
  border-radius: 50%;
  padding: 0;
  background: var(--swatch);
  color: #fff;
  cursor: pointer;
  border: 1px solid color-mix(in srgb, #fff 32%, transparent);

  &[aria-pressed="true"] {
    box-shadow: 0 0 0 2px var(--mist-surface), 0 0 0 3px var(--swatch);
  }
}

.custom-color {
  display: inline-flex;
  align-items: center;

  input {
    border: 1px solid var(--mist-border);
    appearance: none;
    width: 26px;
    height: 26px;
    padding: 3px;
    border-radius: 7px;
    cursor: pointer;
    background: var(--mist-soft);

    &::-webkit-color-swatch-wrapper {
      padding: 0;
    }

    &::-webkit-color-swatch {
      border: 0;
      border-radius: 3px;
    }

    &::-moz-color-swatch {
      border: 0;
      border-radius: 3px;
    }
  }
}

.hex-input {
  width: 80px;
  height: 28px;
  border: 1px solid var(--mist-border);
  background: var(--mist-soft);
  border-radius: 7px;
  color: var(--mist-text);
  padding: 0 6px;
  font: 12px ui-monospace, SFMono-Regular, monospace;

  &[aria-invalid="true"] {
    border-color: #df8079;
  }
}

.accent-error {
  margin: 8px 0 0;
  color: var(--mist-text);
  font-size: 12px;
}

.glass-toggle {
  margin-left: auto;
  flex: none;
}

.sliders {
  display: grid;
  gap: 8px;
  margin-top: 15px;
}

.slider {
  display: grid;
  grid-template-columns: 1fr auto;
  align-items: center;
  column-gap: 6px;
  font-size: 12px;

  output {
    color: var(--mist-muted);
    font-variant-numeric: tabular-nums;
  }

  :deep(.ant-slider) {
    grid-column: 1 / -1;
    margin: 5px 5px 3px;
  }
}

.preview {
  position: sticky;
  top: 12px;
}

.preview-icon {
  color: var(--mist-accent);
  margin-top: 3px;
}

.preview-scene {
  position: relative;
  isolation: isolate;
  display: grid;
  place-items: center;
  min-height: 225px;
  padding: clamp(12px, 3vw, 30px);
  overflow: hidden;
  margin-top: 15px;
  border-radius: 12px;
  background: linear-gradient(150deg, #bfceee, #8e8bd5 66%, #574eae);
  --window: #f4f5ff;
  --ink: #202544;

  &[data-mode="dark"] {
    background: linear-gradient(150deg, #3b5277, #342857 62%, #211e42);
    --window: #222541;
    --ink: #eef0ff;
  }

  &::before,
  &::after {
    content: "";
    position: absolute;
    inset: 25% -15% -62%;
    z-index: -1;
    background: linear-gradient(140deg, color-mix(in srgb, var(--preview-accent) 38%, white), transparent 70%);
    clip-path: polygon(0 53%, 20% 39%, 37% 46%, 62% 9%, 81% 25%, 100% 12%, 100% 100%, 0 100%);
    opacity: .62;
  }

  &::after {
    inset: 39% -19% -56%;
    transform: scaleX(-1);
    background: linear-gradient(120deg, var(--preview-accent), transparent 75%);
  }
}

.preview-window {
  width: min(100%, 270px);
  border-radius: 13px;
  border: 1px solid color-mix(in srgb, var(--ink) 16%, transparent);
  color: var(--ink);
  background: color-mix(in srgb, var(--window) var(--preview-opacity), transparent);
  backdrop-filter: blur(var(--preview-blur));
  box-shadow: 0 16px 35px #191a4930;
  overflow: hidden;
}

.preview-bar {
  @include mixins.centered-row(4px);
  font-size: 10px;
  padding: 8px 10px;
  border-bottom: 1px solid color-mix(in srgb, var(--ink) 13%, transparent);

  i {
    width: 5px;
    height: 5px;
    border-radius: 50%;
    background: var(--preview-accent);
    opacity: .55;
  }

  span {
    margin-left: auto;
    font-weight: 650;
    letter-spacing: .04em;
  }
}

.preview-body {
  padding: 12px;
}

.preview-title {
  font-size: 15px;
  font-weight: 700;
}

.preview-stats {
  display: grid;
  grid-template-columns: minmax(62px, 1fr) minmax(0, 1.1fr);
  gap: 7px;
  margin-top: 7px;

  > div {
    min-width: 0;
    display: grid;
    gap: 2px;
    border-radius: 8px;
    background: color-mix(in srgb, var(--window) 42%, transparent);
    padding: 7px;
  }

  small {
    font-size: 9px;
  }

  strong {
    font-size: 20px;
    line-height: 1;
    letter-spacing: -.07em;
  }

  .preview-chart {
    height: 52px;
    display: flex;
    align-items: flex-end;
    gap: 3px;
  }
}

.preview-chart i {
  flex: 1;
  border-radius: 2px 2px 0 0;
  background: var(--preview-accent);
}

.preview-line {
  @include mixins.centered-row(6px);
  margin-top: 9px;

  i {
    height: 5px;
    width: 5px;
    border-radius: 50%;
    background: var(--preview-accent);
  }

  span {
    display: block;
    height: 4px;
    width: 43%;
    border-radius: 5px;
    background: color-mix(in srgb, var(--ink) 17%, transparent);
  }
}

.preview-summary {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 4px;
  margin-top: 10px;
  color: var(--mist-muted);
  font-size: 12px;

  span:first-child {
    @include mixins.centered-row(6px);
    font-variant-numeric: tabular-nums;
  }

  i {
    width: 8px;
    height: 8px;
    border-radius: 50%;
  }
}

.settings-feedback {
  font-size: 12px;
  margin: 9px 0 0;
  color: var(--mist-muted);

  &:empty {
    margin: 0;
  }
}

@media (max-width: bp.$settings-stack-max) {
  .appearance-grid {
    grid-template-columns: 1fr;
  }

  .preview {
    position: static;
  }
}

@media (prefers-reduced-motion: reduce) {
  .mode {
    transition: none;
  }
}
</style>
