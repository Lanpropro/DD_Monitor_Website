<script setup>
import { ref } from 'vue'
import { withBase } from 'vitepress'
import { pluginContributors } from '../../data/plugin-display.mjs'

const contributors = pluginContributors()
const dismissed = ref('')
</script>

<template>
  <section id="contributors" aria-labelledby="contributors-title">
    <h2 id="contributors-title">插件贡献者</h2>
    <div class="contributors">
      <div v-for="{ login, avatar, works } in contributors" :key="login" class="contributor"
        @mouseenter="dismissed = ''" @focusin="dismissed = ''" @keydown.esc="dismissed = login">
        <a :href="'https://github.com/' + login" target="_blank" rel="noopener noreferrer"
          :aria-label="'访问 ' + login + ' 的 GitHub 主页'" :aria-describedby="'works-' + login">
          <img v-if="avatar" :src="withBase('/contributors/' + avatar)" alt="" loading="lazy" width="48" height="48" />
          <span v-else class="initial" aria-hidden="true">{{ login[0].toUpperCase() }}</span>
          <strong>{{ login }} <span aria-hidden="true">↗</span></strong>
        </a>
        <small v-if="works.length === 1" :id="'works-' + login">{{ works[0] }}</small>
        <template v-else>
          <button type="button" :aria-describedby="'works-' + login" @click="dismissed = ''; $event.currentTarget.focus()">{{ works.length }} 款插件</button>
          <ul :id="'works-' + login" role="tooltip" :hidden="dismissed === login">
            <li v-for="(work, i) in works" :key="i">{{ work }}</li>
          </ul>
        </template>
      </div>
    </div>
  </section>
</template>

<style scoped>
section { margin-top: 32px; padding-top: 28px; scroll-margin-top: var(--vp-nav-height); border-top: 1px solid var(--vp-c-divider); }
h2 { font-size: 21px; font-weight: 700; text-align: center; margin-bottom: 20px; }
.contributors { display: flex; flex-wrap: wrap; justify-content: center; row-gap: 18px; }
.contributor { position: relative; width: calc(100% / 6); text-align: center; padding: 6px 4px; overflow-wrap: anywhere; }
a { display: flex; flex-direction: column; align-items: center; border-radius: 12px; }
img, .initial { border-radius: 50%; margin-bottom: 8px; box-shadow: 0 0 0 1px var(--vp-c-divider); }
.initial { width: 48px; line-height: 48px; font-weight: 600; background: var(--vp-c-brand-soft); }
strong { font-size: 14px; font-weight: 600; }
small, button { color: var(--vp-c-text-2); font-size: 13px; }
button { text-decoration: underline dotted; text-underline-offset: 4px; }
ul {
  display: none; position: absolute; z-index: 2; bottom: 100%; right: 0; max-height: 50vh; overflow-y: auto;
  width: min(260px, 85vw); padding: 12px 16px; border-radius: 12px; border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg-elv); box-shadow: var(--vp-shadow-2); text-align: left; font-size: 13px; line-height: 1.9;
}
.contributor:is(:hover, :focus-within) ul:not([hidden]) { display: block; }
span, a:is(:hover, :focus-visible) strong { color: var(--vp-c-brand-1); }
@media (prefers-reduced-motion: no-preference) {
  img { transition: transform 200ms var(--ease-out); }
  a:is(:hover, :focus-visible) img { transform: translateY(-3px) scale(1.06); }
}
@media (min-width: 621px) {
  .contributor:nth-child(3n+1) ul { left: 0; right: auto; }
  .contributor:nth-child(3n+2) ul { left: 50%; right: auto; transform: translateX(-50%); }
}
@media (max-width: 940px) { .contributor { width: calc(100% / 3); } }
@media (max-width: 620px) {
  .contributor { width: 50%; }
  .contributor:nth-child(odd) ul { left: 0; right: auto; }
}
</style>
