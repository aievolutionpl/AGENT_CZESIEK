import type { OrbMotionTargets } from './particle-orb'
import type { PlasmaPalette, PlasmaSurface } from './plasma'

export interface OrbRenderState {
  count: number
  electrons: readonly { from: number; to: number; progress: number }[]
  level: number
  phase: number
  links: readonly number[]
  motion: Readonly<OrbMotionTargets>
  outline: Readonly<Float32Array>
  positions: Float32Array
  projected: Float32Array
}

const LINK_DISTANCE = 0.3
const ALPHA_BUCKETS = 5
const OUTLINE_BINS = 48
const linkBuckets: number[][] = Array.from({ length: ALPHA_BUCKETS }, () => [])

function bodyPath(cx: number, cy: number, radius: number, radii: Readonly<Float32Array>): Path2D {
  const path = new Path2D()
  const step = (Math.PI * 2) / OUTLINE_BINS

  const point = (bin: number): [number, number] => {
    const index = (bin + OUTLINE_BINS) % OUTLINE_BINS
    const angle = (index + 0.5) * step - Math.PI
    const r = radii[index] * 1.02 + radius * 0.02

    return [cx + Math.cos(angle) * r, cy + Math.sin(angle) * r]
  }

  const [x0, y0] = point(0)
  const [x1, y1] = point(1)
  path.moveTo((x0 + x1) / 2, (y0 + y1) / 2)

  for (let bin = 1; bin <= OUTLINE_BINS; bin += 1) {
    const [x, y] = point(bin)
    const [nx, ny] = point(bin + 1)
    path.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2)
  }

  path.closePath()

  return path
}

/**
 * Layers of light inside the same moving silhouette as the particles. Work
 * in sphere units so the folds stay legible in the desktop orb and the hero.
 * Phase is integrated by the simulation, so changing speed never skips ahead.
 */
function drawCurrents(
  ctx: CanvasRenderingContext2D,
  palette: PlasmaPalette,
  phase: number,
  level: number,
  light: boolean
): void {
  const { front, back, rim } = palette
  const sweep = Math.sin(phase * 0.89)
  const lift = Math.cos(phase * 1.3)
  const bend = 0.74 + level * 0.42

  ctx.rotate(-0.26 + sweep * 0.16)

  for (let layer = 0; layer < 3; layer += 1) {
    const high = layer === 1
    const y = (layer - 1) * 0.25 + 0.11 * Math.sin(phase + layer * 2)
    const bow = bend * (high ? -1 : 1) * (0.94 + lift * 0.32)
    const ink = high ? front : back
    const edge = high ? back : rim
    const offset = sweep * 0.35 * (high ? -1 : 1)
    const fold = new Path2D()
    fold.moveTo(-1.28, y - bow * 0.25)
    fold.bezierCurveTo(-0.48 + offset, y + bow * 1.5, 0.45 + offset, y - bow * 1.55, 1.28, y + bow * 0.4)
    fold.bezierCurveTo(0.46, y - bow * 0.42, -0.38, y + bow * 1.85, -1.28, y - bow * 0.25)

    const silk = ctx.createLinearGradient(-0.93, y + 0.32, 0.87, y - 0.25)
    silk.addColorStop(0, `rgba(${edge}, 0.08)`)
    silk.addColorStop(0.28, `rgba(${ink}, 0.78)`)
    silk.addColorStop(0.5 + offset * 0.22, `rgba(255,255,255,${0.76 + level * 0.2})`)
    silk.addColorStop(0.76, `rgba(${edge}, 0.84)`)
    silk.addColorStop(1, `rgba(${ink}, 0.12)`)
    ctx.fillStyle = silk
    ctx.fill(fold)
    ctx.strokeStyle = `rgba(255,255,255,${light ? 0.6 : 0.4})`
    ctx.lineWidth = 0.009
    ctx.stroke(fold)
  }
}

function drawBody(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  state: OrbRenderState,
  palette: PlasmaPalette,
  light: boolean,
  time: number
): void {
  const { level, outline, phase } = state
  const path = bodyPath(cx, cy, radius, outline)
  ctx.clip(path)
  ctx.translate(cx, cy)
  const size = Math.max(1, Math.max(...outline) * 1.04)
  ctx.scale(size, size)

  const fill = ctx.createRadialGradient(-0.22, -0.34, 0.02, 0, 0, 1.04)
  fill.addColorStop(0, `rgba(255,255,255,${light ? 0.9 : 0.42})`)
  fill.addColorStop(0.46, `rgba(${palette.front}, ${light ? 0.33 : 0.15})`)
  fill.addColorStop(0.82, `rgba(${palette.back}, ${light ? 0.74 : 0.42})`)
  fill.addColorStop(0.94, `rgba(${palette.core}, 0.58)`)
  fill.addColorStop(1, `rgba(${palette.rim}, 0.88)`)
  ctx.fillStyle = fill
  ctx.fillRect(-1.2, -1.2, 2.4, 2.4)

  const sheen = ctx.createConicGradient(phase * 0.54 - 0.8, 0, 0)
  sheen.addColorStop(0, `rgba(${palette.front}, 0.7)`)
  sheen.addColorStop(0.21, `rgba(${palette.back}, 0.36)`)
  sheen.addColorStop(0.4, 'rgba(255,255,255,0.35)')
  sheen.addColorStop(0.62, `rgba(${palette.front}, 0.55)`)
  sheen.addColorStop(0.88, `rgba(${palette.back}, 0)`)
  sheen.addColorStop(1, `rgba(${palette.front}, 0.7)`)
  ctx.fillStyle = sheen
  ctx.fillRect(-1.2, -1.2, 2.4, 2.4)

  ctx.save()
  drawCurrents(ctx, palette, phase, level, light)
  ctx.restore()

  // Edge reflections follow the glass, independently of the voice.
  const glass = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
  glass.addColorStop(0, `rgba(255,255,255,${0.5 + level * 0.38})`)
  glass.addColorStop(0.44, 'rgba(255,255,255,0)')
  glass.addColorStop(0.84, `rgba(${palette.front},0.14)`)
  glass.addColorStop(0.957, 'rgba(255,255,255,0.64)')
  glass.addColorStop(1, `rgba(${palette.rim},0.48)`)
  ctx.fillStyle = glass
  ctx.fillRect(-1.2, -1.2, 2.4, 2.4)
  const hx = -0.37 + 0.08 * Math.sin(time * 0.42)
  const spot = ctx.createRadialGradient(hx, -0.64, 0, hx, -0.64, 0.54)
  spot.addColorStop(0, 'rgba(255,255,255,0.82)')
  spot.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = spot
  ctx.fillRect(-1, -1, 2, 2)
}

function drawLinks(
  ctx: CanvasRenderingContext2D,
  state: OrbRenderState,
  palette: PlasmaPalette,
  light: boolean,
  near: boolean
): void {
  const { level, links, motion, positions: p, projected: out } = state

  if (motion.links <= 0.02 || links.length === 0) {
    return
  }

  const max = LINK_DISTANCE * (1 + level * 0.45)
  ctx.lineWidth = 0.7 + level * 0.5

  for (const bucket of linkBuckets) {
    bucket.length = 0
  }

  for (let k = 0; k < links.length; k += 2) {
    const a = links[k] * 3
    const b = links[k + 1] * 3

    // A link crossing the equator belongs to the near side, in front of the glass.
    if (Math.max(out[a + 2], out[b + 2]) >= 0.5 !== near) {
      continue
    }

    const distance = Math.hypot(p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2])
    const depth = (out[a + 2] + out[b + 2]) / 2
    const strength = Math.max(0, 1 - distance / max) * (0.35 + depth * 0.65)
    const bucket = Math.min(ALPHA_BUCKETS - 1, Math.floor(strength * ALPHA_BUCKETS))
    linkBuckets[bucket].push(out[a], out[a + 1], out[b], out[b + 1])
  }

  for (let bucket = 0; bucket < ALPHA_BUCKETS; bucket += 1) {
    const segments = linkBuckets[bucket]

    if (segments.length === 0) {
      continue
    }

    const alpha = ((bucket + 1) / ALPHA_BUCKETS) * motion.links * (0.3 + level * 0.25) * (light ? 1.05 : 0.82)
    ctx.strokeStyle = `rgba(${near ? palette.front : palette.back}, ${alpha.toFixed(3)})`
    ctx.beginPath()

    for (let index = 0; index < segments.length; index += 4) {
      ctx.moveTo(segments[index], segments[index + 1])
      ctx.lineTo(segments[index + 2], segments[index + 3])
    }

    ctx.stroke()
  }
}

/**
 * Whether a projected point has fallen outside the glass body's silhouette.
 * The outline carries one radius per angular bin (see `ParticleOrb.traceOutline`),
 * so the bin the point falls in holds the cloud's edge in that direction.
 */
function outsideBody(cx: number, cy: number, state: OrbRenderState, x: number, y: number): boolean {
  const bins = state.outline.length

  if (bins === 0) {
    return false
  }

  const dx = x - cx
  const dy = y - cy
  const angle = Math.atan2(dy, dx) + Math.PI
  const bin = Math.min(bins - 1, Math.floor((angle / (Math.PI * 2)) * bins))

  return Math.hypot(dx, dy) > state.outline[bin] * 1.02
}

function drawParticles(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  state: OrbRenderState,
  palette: PlasmaPalette,
  light: boolean,
  near: boolean,
  radius: number
): void {
  const { count, level, motion, projected: out } = state
  const dot = Math.max(0.42, radius / 170) * (1 + level * 0.3)

  const alpha = near
    ? Math.min(1, (motion.brightness + level * 0.15) * (light ? 0.72 : 0.9))
    : motion.brightness * (light ? 0.9 : 0.55)

  if (near) {
    // Sparse bloom pass: only the brightest near points get a halo.
    ctx.save()
    ctx.shadowColor = `rgba(${palette.highlight}, ${light ? 0.25 : 0.7})`
    ctx.shadowBlur = dot * (light ? 3 : 6)
    ctx.fillStyle = `rgba(${palette.highlight}, ${light ? 0.14 : 0.24})`
    ctx.beginPath()

    for (let index = 0; index < count; index += 7) {
      const i3 = index * 3

      if (out[i3 + 2] < 0.65 || outsideBody(cx, cy, state, out[i3], out[i3 + 1])) {
        continue
      }

      ctx.moveTo(out[i3] + dot * 1.8, out[i3 + 1])
      ctx.arc(out[i3], out[i3 + 1], dot * 1.8, 0, Math.PI * 2)
    }

    ctx.fill()
    ctx.restore()
  }

  ctx.fillStyle = `rgba(${near ? '255, 255, 255' : palette.back}, ${alpha.toFixed(3)})`
  ctx.beginPath()

  for (let index = 0; index < count; index += 1) {
    const i3 = index * 3
    const depth = out[i3 + 2]

    if (depth >= 0.5 !== near) {
      continue
    }

    // A dot projected past the glass outline would read as a speck floating
    // beside the orb instead of part of it. The outline smooths the cloud's
    // silhouette (and perspective pushes the nearest points outward), so a
    // handful of dots always landed outside it: drop those.
    if (outsideBody(cx, cy, state, out[i3], out[i3 + 1])) {
      continue
    }

    const size = dot * (0.55 + depth * 0.9)
    ctx.moveTo(out[i3] + size, out[i3 + 1])
    ctx.arc(out[i3], out[i3 + 1], size, 0, Math.PI * 2)
  }

  ctx.fill()
}

function drawElectrons(
  ctx: CanvasRenderingContext2D,
  state: OrbRenderState,
  palette: PlasmaPalette,
  light: boolean,
  radius: number
): void {
  const dot = Math.max(0.6, radius / 150) * (1 + state.level * 0.25)
  const out = state.projected

  for (const electron of state.electrons) {
    const a = electron.from * 3
    const b = electron.to * 3

    // Travelling particles remain on the visible face of the glass.
    if (Math.max(out[a + 2], out[b + 2]) < 0.5) {
      continue
    }

    const x = out[a] + (out[b] - out[a]) * electron.progress
    const y = out[a + 1] + (out[b + 1] - out[a + 1]) * electron.progress
    const tail = Math.min(0.18, electron.progress)
    const tx = out[a] + (out[b] - out[a]) * (electron.progress - tail)
    const ty = out[a + 1] + (out[b + 1] - out[a + 1]) * (electron.progress - tail)
    const trail = ctx.createLinearGradient(tx, ty, x, y)
    trail.addColorStop(0, `rgba(${palette.front}, 0)`)
    trail.addColorStop(1, `rgba(${palette.highlight}, ${light ? 0.55 : 0.85})`)
    ctx.save()
    ctx.strokeStyle = trail
    ctx.lineWidth = dot * 2.5
    ctx.shadowColor = `rgba(${palette.core}, ${light ? 0.35 : 0.75})`
    ctx.shadowBlur = dot * 5
    ctx.beginPath()
    ctx.moveTo(tx, ty)
    ctx.lineTo(x, y)
    ctx.stroke()
    ctx.restore()
    const glow = ctx.createRadialGradient(x, y, 0, x, y, dot * 6)
    glow.addColorStop(0, light ? `rgba(${palette.core}, 0.95)` : 'rgba(255, 255, 255, 0.95)')
    glow.addColorStop(0.3, `rgba(${palette.core}, 0.55)`)
    glow.addColorStop(1, `rgba(${palette.front}, 0)`)
    ctx.fillStyle = glow
    ctx.beginPath()
    ctx.arc(x, y, dot * 6, 0, Math.PI * 2)
    ctx.fill()
  }
}

/** Far network, glass, near network, then moving light. */
export function drawOrb(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  palette: PlasmaPalette,
  surface: PlasmaSurface,
  time: number,
  state: OrbRenderState
): void {
  const light = surface === 'light'
  drawLinks(ctx, state, palette, light, false)
  drawParticles(ctx, cx, cy, state, palette, light, false, radius)
  ctx.save()
  ctx.globalCompositeOperation = 'source-over'
  drawBody(ctx, cx, cy, radius, state, palette, light, time)
  ctx.restore()
  drawLinks(ctx, state, palette, light, true)
  drawParticles(ctx, cx, cy, state, palette, light, true, radius)
  drawElectrons(ctx, state, palette, light, radius)
}
