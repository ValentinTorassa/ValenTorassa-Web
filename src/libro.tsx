import './analytics'
import './index.css'
import './libro.css'
import LibroPage from './LibroPage.tsx'
import { mount } from './mount.tsx'
import { languageFromPath } from './site'

// The build writes the market it rendered for (vercel.json serves it by country); `vite dev` has none.
const market = document.documentElement.dataset.market === 'ar' ? 'ar' : 'intl'

mount(<LibroPage language={languageFromPath(window.location.pathname)} market={market} />)
