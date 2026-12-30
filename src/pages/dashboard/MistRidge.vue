<script setup lang="ts">
import { useId } from 'vue'

const uid = useId()
const paint = (name: string) => `url(#${uid}-${name})`

// 双峰 M 形主山脊，呼应品牌标志。
const ridge = 'M150 150C186 128 214 92 236 62C246 48 252 36 259 33C266 30 271 38 278 49C286 62 293 76 301 78C309 80 316 68 326 52C335 37 342 22 350 20C358 18 363 27 370 40C384 66 398 92 420 108'
const stars = [[206, 18, .9], [226, 34, .6], [266, 14, .8], [312, 40, .6], [372, 58, .7], [188, 44, .6], [252, 26, .6]]
</script>

<template>
  <div class="dashboard-ridge" aria-hidden="true">
    <svg viewBox="110 0 290 140" preserveAspectRatio="xMaxYMax meet" focusable="false">
      <defs>
        <radialGradient :id="`${uid}-glow`">
          <stop class="ridge-glow-a" />
          <stop offset=".45" class="ridge-glow-b" />
          <stop offset="1" class="ridge-glow-c" />
        </radialGradient>
        <linearGradient :id="`${uid}-far`" x2="0" y2="1">
          <stop class="ridge-far-a" /><stop offset="1" class="ridge-far-b" />
        </linearGradient>
        <linearGradient :id="`${uid}-main`" x2=".25" y2="1">
          <stop class="ridge-main-a" /><stop offset=".55" class="ridge-main-b" /><stop offset="1" class="ridge-main-c" />
        </linearGradient>
        <linearGradient :id="`${uid}-mid`" x2="0" y2="1">
          <stop class="ridge-mid-a" /><stop offset="1" class="ridge-mid-b" />
        </linearGradient>
        <linearGradient :id="`${uid}-rim`" gradientUnits="userSpaceOnUse" x1="190" y1="0" x2="400" y2="0">
          <stop class="ridge-rim-a" /><stop offset=".35" class="ridge-rim-b" /><stop offset=".75" class="ridge-rim-b" /><stop offset="1" class="ridge-rim-a" />
        </linearGradient>
        <radialGradient :id="`${uid}-mist`">
          <stop class="ridge-mist-a" /><stop offset="1" class="ridge-mist-b" />
        </radialGradient>
      </defs>

      <ellipse cx="290" cy="70" rx="110" ry="84" :fill="paint('glow')" />
      <circle class="ridge-sun" cx="288" cy="70" r="10" />
      <g class="ridge-night">
        <circle v-for="[cx, cy, r] in stars" :key="cx" :cx="cx" :cy="cy" :r="r" />
        <path class="ridge-moon" d="M290 26a9 9 0 1 0 8.6 12.4A7.6 7.6 0 0 1 290 26Z" />
      </g>

      <path :fill="paint('far')" d="M60 150C110 128 140 104 168 96C190 90 200 100 218 90C240 78 262 70 282 74C300 78 318 60 336 62C356 64 372 50 420 44V150Z" />
      <g transform="translate(-16 10)">
        <path :fill="paint('main')" :d="`${ridge}V150Z`" />
        <path class="ridge-shade" d="M259 33C266 30 271 38 278 49C286 62 293 76 301 78L292 150H262C270 112 262 70 259 33Z" />
        <path class="ridge-shade" d="M350 20C358 18 363 27 370 40C384 66 398 92 420 108V150H360C366 104 356 60 350 20Z" />
        <path :d="ridge" fill="none" :stroke="paint('rim')" stroke-width="1.1" stroke-linecap="round" vector-effect="non-scaling-stroke" />
      </g>
      <ellipse cx="290" cy="98" rx="130" ry="16" :fill="paint('mist')" />
      <path :fill="paint('mid')" d="M-1200 150V128L0 124C50 118 90 104 132 106C170 108 196 92 232 94C270 96 290 112 330 104C360 98 380 86 420 88V150Z" />
      <path class="ridge-rim-soft" d="M132 106C170 108 196 92 232 94C270 96 290 112 330 104C360 98 380 86 420 88" fill="none" stroke-width=".8" vector-effect="non-scaling-stroke" />
      <ellipse cx="200" cy="118" rx="150" ry="12" :fill="paint('mist')" />
      <path class="ridge-near" d="M-1200 150V136L-10 134C60 126 120 132 180 124C240 116 280 128 330 122C364 118 390 112 420 114V150Z" />
    </svg>
  </div>
</template>
