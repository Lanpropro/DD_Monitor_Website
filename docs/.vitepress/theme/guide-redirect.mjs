// 拆分前分享出去的 /guide#小节 链接仍应定位到原来的段落。
const sections = {
  plugins: ['安装插件', '升级或禁用插件'],
  platforms: ['添加其他平台直播间'],
  faq: ['常见问题', '插件导入成功-却不能播放', '有画面-没有聊天', '画质名称为什么不是统一的-1080p', '海外直播加载失败'],
  feedback: ['反馈问题'],
  contribute: ['贡献插件', '首次申请收录社区插件', '收录后如何更新', '如何直接贡献源码']
}

export function movedGuideSection(hash) {
  for (const [page, headings] of Object.entries(sections)) {
    if (headings.some(id => '#' + encodeURIComponent(id) === hash)) return '/guide/' + page
  }
}
