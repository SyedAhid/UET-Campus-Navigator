import { MAP_COLORS } from './uiConfig.js'

const LEGEND_ITEMS = [
  { label: 'Start', type: 'dot', color: MAP_COLORS.start },
  { label: 'Destination', type: 'dot', color: MAP_COLORS.end },
  { label: 'Campus place', type: 'dot', color: MAP_COLORS.place },
  { label: 'Route', type: 'line', color: MAP_COLORS.route },
  { label: 'Campus graph', type: 'line', color: MAP_COLORS.graph },
  { label: 'Explored road', type: 'line', color: MAP_COLORS.explored },
  { label: 'Visited node', type: 'dot', color: MAP_COLORS.visited },
  { label: 'Current node', type: 'ring', color: MAP_COLORS.current },
]

function Legend() {
  return (
    <ul className="legend" aria-label="Map legend">
      {LEGEND_ITEMS.map(item => (
        <li key={item.label}>
          <span
            className={`swatch swatch-${item.type}`}
            style={{ '--swatch-color': item.color }}
            aria-hidden="true"
          />
          {item.label}
        </li>
      ))}
    </ul>
  )
}

export default Legend
