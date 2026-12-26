<script setup>
import { withBase } from 'vitepress'
</script>

<template>
  <section class="plugin-submission" aria-label="申请收录社区插件" data-reveal id="share">
    <span class="vpi-social-github submission-mark" aria-hidden="true"></span>
    <div>
      <h2>也有一个插件想分享？</h2>
      <p>在自己的公开 GitHub 仓库发布稳定版并附上插件 ZIP，再用仓库所有者账号提交首次申请。收录后，官方会定期检查新版本，无需重复申请。<a :href="withBase('/guide#贡献插件')">查看贡献指南</a></p>
    </div>
    <div class="submission-actions">
      <a class="submit-plugin" href="https://github.com/Lanpropro/DD_Monitor_Plugins/issues/new?template=4-community.yml"
        target="_blank" rel="noopener noreferrer"><span class="vpi-social-github" aria-hidden="true"></span>申请收录</a>
      <a class="star-plugin" href="https://github.com/Lanpropro/DD_Monitor_Plugins" aria-label="前往 GitHub 插件仓库，手动点亮 Star"
        target="_blank" rel="noopener noreferrer">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2 3.1 6.4 7.1 1-5.1 5 1.2 7.1L12 18.1l-6.3 3.4 1.2-7.1-5.1-5 7.1-1Z" /></svg>Star
      </a>
    </div>
  </section>
</template>

<style scoped>
.plugin-submission {
  --submission-ink: #3b3c43;
  --submission-text: #686970;
  --submission-surface: #f6f6f8;
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: clamp(20px, 2vw, 36px);
  width: min(100%, clamp(880px, 65.25vw, 1340px));
  margin: clamp(48px, 5vw, 96px) auto 0;
  padding: clamp(28px, 2.5vw, 52px) clamp(32px, 3.75vw, 76px);
  border: 1px solid #deb395;
  border-radius: clamp(22px, 1.6vw, 30px);
  background: var(--submission-surface);
  box-shadow: 0 14px 50px #80533b16, 0 5px 25px #81523709;
  color: var(--submission-ink);
  text-align: left;
}
.dark .plugin-submission {
  --submission-ink: #f0f2fa;
  --submission-text: var(--vp-c-text-2);
  --submission-surface: var(--vp-c-bg-soft);
  border-color: var(--vp-c-divider);
  box-shadow: 0 14px 50px #0002;
}
.plugin-submission .vpi-social-github { --icon: url('./github.svg'); }
.submission-mark { font-size: clamp(48px, 3.8vw, 76px); }
.plugin-submission h2 { font-size: clamp(22px, 1.68vw, 34px); font-weight: 750; line-height: 1.3; margin: 0 0 6px; }
.plugin-submission p { margin: 0; font-size: clamp(15px, 1.08vw, 22px); line-height: 1.6; color: var(--submission-text); text-wrap: balance; }
.plugin-submission p a { color: var(--vp-c-brand-1); white-space: nowrap; text-underline-offset: .2em; }
.plugin-submission p a:is(:hover, :focus-visible) { text-decoration: underline; }
.submission-actions { display: inline-flex; font-size: clamp(15px, 1.08vw, 22px); border-radius: 99px; box-shadow: 0 5px 16px #15151b12, inset 0 0 0 1px #77778026; }
.submission-actions a { display: inline-flex; align-items: center; justify-content: center; gap: .6em; min-height: 3.2em; padding: 0 1.8em; font-weight: 700; white-space: nowrap; }
.submission-actions a:focus-visible { outline-offset: -3px; }
.submit-plugin { background: var(--submission-ink); color: var(--submission-surface); border-radius: 99px 0 0 99px; }
.submit-plugin .vpi-social-github { font-size: 1.2em; }
.star-plugin { color: var(--submission-ink); border-radius: 0 99px 99px 0; }
.star-plugin svg { width: 1.1em; height: 1.1em; fill: #edb100; stroke: #edb100; stroke-width: 1.8; stroke-linejoin: round; }
@media (prefers-reduced-motion: no-preference) {
  .plugin-submission:not(.reveal-pending) .star-plugin svg { animation: star-in 640ms 160ms var(--ease-out) backwards; }
  @keyframes star-in {
    from { opacity: 0; transform: scale(.4) rotate(-60deg); }
    50% { opacity: 1; transform: scale(1.35) rotate(14deg); }
    75% { transform: scale(.94) rotate(-4deg); }
  }
  .submission-actions, .submission-actions :is(svg, span) { transition: transform 230ms var(--ease-out), filter 230ms; }
  .submission-actions:focus-within, .submission-actions:hover { transform: translateY(-3px); filter: drop-shadow(0 5px 8px #16142218); }
  .submission-actions:has(a:active) { transform: scale(.97); }
  .star-plugin:is(:hover, :focus-visible) svg { transform: rotate(72deg) scale(1.25); filter: drop-shadow(0 0 5px #ffc40088); }
  .submit-plugin:is(:hover, :focus-visible) span { transform: translateY(-2px) rotate(-12deg) scale(1.12); }
}
@media (max-width: 960px) {
  .plugin-submission { grid-template-columns: auto 1fr; }
  .submission-actions { grid-column: 2; justify-self: start; }
}
@media (max-width: 760px) {
  .plugin-submission { grid-template-columns: 1fr; gap: 16px; justify-items: center; text-align: center; padding: 26px 16px; }
  .plugin-submission p { font-size: 14px; }
  .submission-actions { grid-column: 1; justify-self: center; font-size: 14px; }
  .submission-actions a { padding-inline: 1.15em; }
}
</style>
