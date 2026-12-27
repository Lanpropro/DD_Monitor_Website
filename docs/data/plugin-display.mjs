import plugins from './plugins.json' with { type: 'json' }

export const platformGroups = {
  domestic_live: ['huya_live', 'douyu_live', 'douyin_live', 'qie_live', 'tencent_video_live'],
  global_live: ['twitch_live', 'youtube_live', 'chzzk_live']
}
const platformIds = Object.values(platformGroups).flat()
export const displayPlugins = plugins.filter(plugin => !platformIds.includes(plugin.id)).map(plugin => {
  const ids = platformGroups[plugin.id]
  if (!ids) return plugin
  const platforms = ids.map(id => plugins.find(item => item.id === id))
  return { ...plugin, category: plugin.id === 'domestic_live' ? '国内直播' : '海外直播',
    platforms: platforms.flatMap(item => item.platforms), icons: platforms.flatMap(item => item.icons),
    description: plugin.id === 'domestic_live' ? '按需选择虎牙、斗鱼、抖音、企鹅体育和腾讯视频直播。' : '按需选择 Twitch、YouTube 与 CHZZK 的独立平台插件。',
    features: ['按平台选择下载', '独立安装与更新', '沿用原有关注与分组'], platformPlugins: platforms }
})

// 全部视图保留平台组。选中地区或搜索具体平台时，直接展示独立安装包。
export function catalogEntries(category, query) {
  const normalize = text => text.replace(/\s+/g, '').toLowerCase()
  const keyword = normalize(query)
  const matches = text => normalize(text).includes(keyword)
  return displayPlugins.flatMap(plugin => {
    if (category !== '全部' && category !== plugin.category) return []
    const group = plugin.platformPlugins
    const matchGroup = group && keyword && [plugin.name, plugin.id].some(matches)
    if (group && category === '全部' && (!keyword || matchGroup)) return [plugin]
    return (group || [plugin]).filter(p => matchGroup ||
      [p.name, p.id, ...p.platforms, p.communityAuthor || ''].some(matches))
  })
}

export const countPlugins = entries => entries.reduce((count, p) => count + (p.platformPlugins?.length || 1), 0)

export function pluginContributors(entries = plugins) {
  // Maintenance, bundled features and historical contributions have no independent registration.
  const people = new Map([
    ['Lanpropro', 'Lanpropro.jpg', '插件开发与维护'],
    ['Mrhaimian', 'Mrhaimian.png', 'B 站稍后再看'],
    ['reon-nynes', 'reon-nynes.png', 'B 站直播互动'],
    ['Soraray', 'Soraray.jpg', '实时翻译预览版']
  ].map(([login, avatar, work]) => [login.toLowerCase(), { login, avatar, works: [work] }]))
  for (const { communityAuthor: login, communityAvatar: avatar, name } of entries) {
    if (!login || login.toLowerCase() === 'sarff11') continue
    const key = login.toLowerCase()
    if (!people.has(key)) people.set(key, { login, avatar, works: [] })
    people.get(key).works.push(name)
  }
  return [...people.values()]
}
