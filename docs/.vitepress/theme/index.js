import DefaultTheme from 'vitepress/theme'
import HomePage from './HomePage.vue'
import PluginCatalog from './PluginCatalog.vue'
import PluginInfo from './PluginInfo.vue'
import PlatformDownloads from './PlatformDownloads.vue'
import PluginSubmission from './PluginSubmission.vue'
import ThemeLayout from './ThemeLayout.vue'
import FeatureDemo from './FeatureDemo.vue'
import DocMeta from './DocMeta.vue'
import './style.css'
import './dock.css'
import './opening.css'
import './documents.css'

export default {
  extends: DefaultTheme,
  Layout: ThemeLayout,
  enhanceApp({ app }) {
    app.component('HomePage', HomePage)
    app.component('PluginCatalog', PluginCatalog)
    app.component('PluginInfo', PluginInfo)
    app.component('PlatformDownloads', PlatformDownloads)
    app.component('PluginSubmission', PluginSubmission)
    app.component('FeatureDemo', FeatureDemo)
    app.component('DocMeta', DocMeta)
  }
}
