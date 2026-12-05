import { render } from 'preact'
import './styles.css'
import { App } from './app/App'
import { initSession } from './data/session'

initSession()

render(<App />, document.getElementById('app')!)
