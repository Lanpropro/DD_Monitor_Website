<script setup>
import { withBase } from 'vitepress'

const contributors = [
  { login: 'Lanpropro', format: 'jpg', work: '插件开发与维护' },
  { login: 'laplace-dragon', format: 'png', work: 'DD 轨迹' },
  { login: 'Mrhaimian', format: 'png', work: 'B 站稍后再看' },
  { login: 'reon-nynes', format: 'png', work: 'B 站直播互动' },
  { login: 'Soraray', format: 'jpg', work: '实时翻译预览版' },
  { login: 'Sarff11', format: 'png', work: '比赛二路同步' }
]
</script>

<template>
  <section id="contributors" aria-labelledby="contributors-title">
    <h2 id="contributors-title">插件贡献者</h2>
    <div class="contributors">
      <a v-for="{ login, format, work } in contributors" :key="login"
        :href="'https://github.com/' + login" target="_blank" rel="noopener noreferrer"
        :title="'访问 ' + login + ' 的 GitHub 主页'">
        <img :src="withBase('/contributors/' + login + '.' + format)" alt="" loading="lazy" width="48" height="48" />
        <strong>{{ login }} <span aria-hidden="true">↗</span></strong>
        <small>{{ work }}</small>
      </a>
    </div>
  </section>
</template>

<style scoped>
section { margin-top: 32px; padding-top: 28px; scroll-margin-top: var(--vp-nav-height); border-top: 1px solid var(--vp-c-divider); }
h2 { font-size: 21px; font-weight: 700; text-align: center; margin-bottom: 20px; }
.contributors { display: grid; grid-template-columns: repeat(6, 1fr); gap: 18px 8px; }
a { display: flex; flex-direction: column; align-items: center; padding: 6px 0; border-radius: 12px; }
img { border-radius: 50%; margin-bottom: 8px; box-shadow: 0 0 0 1px var(--vp-c-divider); }
strong { font-size: 14px; font-weight: 600; }
small { color: var(--vp-c-text-2); font-size: 13px; }
span, a:is(:hover, :focus-visible) strong { color: var(--vp-c-brand-1); }
@media (prefers-reduced-motion: no-preference) {
  img { transition: transform 200ms var(--ease-out); }
  a:is(:hover, :focus-visible) img { transform: translateY(-3px) scale(1.06); }
}
@media (max-width: 940px) { .contributors { grid-template-columns: repeat(3, 1fr); } }
@media (max-width: 500px) { .contributors { grid-template-columns: repeat(2, 1fr); } }
</style>
