---
title: 下载与兼容性
---

<script setup>
import release from './data/software-release.json'
import plugins from './data/plugins.json'
import { withBase } from 'vitepress'
</script>

# 下载 DD 监控室 CE

## Windows 安装器

支持 Windows 10 / 11 64 位。下载安装器，按提示安装后启动，无需另外安装 Python 或播放器运行库。

<div class="card-actions">
  <a class="action primary" :href="release.mirror || release.download">下载 {{ release.tag }} 安装器</a>
  <a v-if="release.mirror" class="action secondary" :href="release.download">GitHub 备用下载</a>
  <a class="action secondary" :href="release.release">查看 {{ release.tag }} 发布说明</a>
</div>

<p>当前正式版 <strong>{{ release.tag }}</strong>，发布于 {{ release.publishedOn }}。上方按钮直接下载官方 <code>{{ release.packageName }}</code>。GitHub 自动生成的 Source code 是源码，不是安装器。</p>

<details><summary>核对安装包 SHA256</summary>
<code class="checksum">{{ release.sha256 }}</code>
</details>

安装器支持创建快捷方式及卸载。[安装与启动帮助](/guide#启动软件)。

仍在使用 0.8 的用户，可在「设置 → 软件更新」检查新版本，也可用上方的正式版安装器覆盖升级并保留配置。

## 插件兼容性

建议先将软件升级到最新正式版，再安装插件。各插件的最低软件版本见下表，还需要配套软件提供相应功能与运行库。

<table>
<thead><tr><th>插件</th><th>下载版本</th><th>最低软件版本</th><th>使用要求</th></tr></thead>
<tbody><tr v-for="plugin in plugins" :key="plugin.id"><td><a :href="withBase('/plugins/' + plugin.id)">{{ plugin.name }}</a></td><td>{{ plugin.version }}</td><td>{{ plugin.minAppVersion }}</td><td>{{ plugin.id === 'bili_watchlater' ? '0.8 热修复 1；共享拖影与实时弹幕来源接口' : plugin.id === 'proxy_control' ? '自备订阅或节点；首次内核准备需联网' : plugin.minAppVersion === '0.8' ? '先升级至 0.8 热修复 1；按平台安装' : plugin.id === 'match_sync' ? '比赛同步接口、PyAV、NumPy、FFmpeg' : '查看插件发布说明中的接口与使用要求' }}</td></tr></tbody>
</table>

v0.5 将播放内核升级为 libmpv，增加编解码与硬件录制设置、Qt Quick 弹幕绘制、通知中心及 B 站弹幕发送。旧 v0.2 用户首次需手动升级软件，之后可使用配套版本提供的更新功能。新插件依赖的后续改进，以对应插件发布页的要求为准。

::: warning 旧 v0.2 的兼容限制
此前核实的 v0.2 EXE 附件缺少 `ddm.live_danmaku`、`ddm.global_danmaku`、`ddm.auto_quality` 等模块，不能只替换插件 ZIP 来补齐。请先升级软件。
:::

## 插件下载

[浏览全部插件](/plugins/)，选择需要的平台或比赛同步功能。每个插件有独立版本、固定下载链接与 SHA256 校验值，不要求所有插件同时更新。

下载后在「设置 → 插件」导入 ZIP、勾选启用并保存重启。[查看安装与升级帮助](/guide#安装插件)。

## 从源码运行

需要 Python 3.10+、libmpv 运行库、FFmpeg，以及当前软件仓库 `requirements.txt` 中的依赖。比赛同步还需要 PyAV 与 NumPy。

[打开软件源码与完整安装说明](https://github.com/Lanpropro/DD_Monitor_CE)

GitHub 附件下载速度取决于网络环境。下载异常时打开官方发布页重试，避免使用来源不明的重打包文件。
