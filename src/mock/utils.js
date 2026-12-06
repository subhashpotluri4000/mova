// Mock timestamps are generated relative to "now" so the demo never looks stale.
const DAY = 86400000
const HOUR = 3600000
export const ago = ({ d = 0, h = 0, m = 0 } = {}) => new Date(Date.now() - d * DAY - h * HOUR - m * 60000).toISOString()
