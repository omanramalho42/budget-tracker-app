import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'

/** Desenho em uma tela 2D, para as faces da moeda, do cartão e da nota. */
function drawn(
  width: number,
  height: number,
  paint: (context: CanvasRenderingContext2D) => void,
) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  paint(canvas.getContext('2d')!)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

function coinFace(base: string, mark: string) {
  return drawn(256, 256, (context) => {
    context.fillStyle = base
    context.fillRect(0, 0, 256, 256)
    context.strokeStyle = mark
    context.lineWidth = 10
    context.beginPath()
    context.arc(128, 128, 100, 0, Math.PI * 2)
    context.stroke()
    context.fillStyle = mark
    context.font = '800 150px system-ui, sans-serif'
    context.textAlign = 'center'
    context.textBaseline = 'middle'
    context.fillText('$', 128, 136)
  })
}

function coin(base: string, edge: string, mark: string) {
  const geometry = new THREE.CylinderGeometry(0.46, 0.46, 0.11, 56)
  const metal = { metalness: 0.45, roughness: 0.42 }
  const face = new THREE.MeshStandardMaterial({
    ...metal,
    map: coinFace(base, mark),
  })
  const mesh = new THREE.Mesh(geometry, [
    new THREE.MeshStandardMaterial({ ...metal, color: edge }),
    face,
    face,
  ])
  // a face olha para a câmera
  mesh.rotation.x = Math.PI / 2
  return new THREE.Group().add(mesh)
}

function roundedPlate(width: number, height: number, radius: number) {
  const [x, y] = [-width / 2, -height / 2]
  const shape = new THREE.Shape()
  shape.moveTo(x + radius, y)
  shape.lineTo(x + width - radius, y)
  shape.quadraticCurveTo(x + width, y, x + width, y + radius)
  shape.lineTo(x + width, y + height - radius)
  shape.quadraticCurveTo(x + width, y + height, x + width - radius, y + height)
  shape.lineTo(x + radius, y + height)
  shape.quadraticCurveTo(x, y + height, x, y + height - radius)
  shape.lineTo(x, y + radius)
  shape.quadraticCurveTo(x, y, x + radius, y)
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: 0.03,
    bevelEnabled: true,
    bevelSize: 0.01,
    bevelThickness: 0.01,
    bevelSegments: 2,
  })
  // a imagem ocupa a placa inteira
  const position = geometry.attributes.position
  const uv = geometry.attributes.uv
  for (let index = 0; index < position.count; index++) {
    uv.setXY(
      index,
      (position.getX(index) - x) / width,
      (position.getY(index) - y) / height,
    )
  }
  return geometry
}

function creditCard() {
  const map = drawn(640, 400, (context) => {
    const fill = context.createLinearGradient(0, 0, 640, 400)
    fill.addColorStop(0, '#8b5cf6')
    fill.addColorStop(1, '#4c1dc9')
    context.fillStyle = fill
    context.fillRect(0, 0, 640, 400)
    context.fillStyle = 'rgba(255,255,255,.14)'
    context.beginPath()
    context.arc(560, 60, 230, 0, Math.PI * 2)
    context.fill()
    context.fillStyle = '#ffc56b'
    context.beginPath()
    context.roundRect(54, 120, 92, 68, 12)
    context.fill()
    context.fillStyle = 'rgba(255,255,255,.9)'
    for (let dot = 0; dot < 16; dot++) {
      context.beginPath()
      context.arc(66 + dot * 27 + Math.floor(dot / 4) * 22, 262, 8, 0, 7)
      context.fill()
    }
    context.fillRect(54, 324, 190, 14)
  })
  return new THREE.Mesh(
    roundedPlate(1.6, 1, 0.1),
    new THREE.MeshStandardMaterial({ map, metalness: 0.2, roughness: 0.3 }),
  )
}

function receipt() {
  const map = drawn(320, 512, (context) => {
    context.fillStyle = '#fffdf8'
    context.fillRect(0, 0, 320, 512)
    context.fillStyle = '#241548'
    context.fillRect(80, 40, 160, 20)
    context.fillStyle = '#b9afcf'
    for (let line = 0; line < 8; line++) {
      context.fillRect(36, 104 + line * 36, 100 + ((line * 47) % 60), 11)
      context.fillRect(236, 104 + line * 36, 48, 11)
    }
    context.fillStyle = '#241548'
    context.fillRect(36, 420, 90, 24)
    context.fillStyle = '#ff7a1a'
    context.fillRect(196, 420, 88, 24)
  })
  const geometry = new THREE.PlaneGeometry(1, 1.6, 1, 24)
  // o papel faz uma onda, como uma nota recém-impressa
  const position = geometry.attributes.position
  for (let index = 0; index < position.count; index++) {
    position.setZ(index, Math.sin(position.getY(index) * 3.2) * 0.11)
  }
  geometry.computeVertexNormals()
  return new THREE.Mesh(
    geometry,
    new THREE.MeshStandardMaterial({
      map,
      roughness: 0.85,
      side: THREE.DoubleSide,
    }),
  )
}

function dispose(root: THREE.Object3D) {
  root.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return
    node.geometry.dispose()
    for (const material of [node.material].flat()) {
      material.map?.dispose()
      material.dispose()
    }
  })
}

export type Scene = {
  /** Quanto o topo da página já rolou, de 0 a 1. */
  setScroll: (value: number) => void
  /** Gira tudo em volta do Monny, em resposta a um toque. */
  spin: () => void
  destroy: () => void
}

/**
 * Monny no centro, com moedas, cartão e nota em órbita: passam pela frente e
 * por trás dele. Lança se o navegador não tiver WebGL.
 */
export async function startScene(
  canvas: HTMLCanvasElement,
  { body, still }: { body: string; still: boolean },
): Promise<Scene> {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: 'low-power',
  })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75))
  renderer.toneMapping = THREE.ACESFilmicToneMapping

  const scene = new THREE.Scene()
  const environment = new THREE.PMREMGenerator(renderer)
  const room = environment.fromScene(new RoomEnvironment(), 0.04)
  scene.environment = room.texture
  scene.environmentIntensity = 0.75
  environment.dispose()
  const sun = new THREE.DirectionalLight('#ffd9ae', 1.5)
  sun.position.set(3, 4, 5)
  scene.add(sun)

  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 40)
  camera.position.z = 11
  const world = new THREE.Group()
  scene.add(world)

  let art: THREE.Texture
  try {
    art = await new THREE.TextureLoader().loadAsync(body)
  } catch (error) {
    room.dispose()
    renderer.dispose()
    throw error
  }
  art.colorSpace = THREE.SRGBColorSpace
  const image = art.image as HTMLImageElement
  const monny = new THREE.Mesh(
    new THREE.PlaneGeometry((3.9 * image.width) / image.height, 3.9),
    new THREE.MeshBasicMaterial({
      map: art,
      transparent: true,
      // sem isso, as bordas vazias da imagem esconderiam as moedas de trás
      alphaTest: 0.35,
      toneMapped: false,
    }),
  )
  world.add(monny)

  const gold = () => coin('#ffb43d', '#ff9a1f', '#8a3b00')
  const violet = () => coin('#8f63ff', '#6d3df0', '#efe6ff')
  // raio, altura, posição na volta e tamanho
  const orbit = (
    [
      [gold(), 2.75, 1.25, 0.2, 1.15],
      [creditCard(), 2.95, -0.75, 1.2, 1],
      [violet(), 2.6, 0.45, 2.15, 1],
      [gold(), 2.9, -1.55, 2.9, 0.85],
      [receipt(), 2.85, 0.75, 3.7, 0.95],
      [violet(), 2.7, -1.2, 4.6, 1.2],
      [gold(), 2.6, 1.75, 5.3, 0.7],
    ] as const
  ).map(([object, radius, height, angle, size]) => {
    object.scale.setScalar(size)
    world.add(object)
    return { object, radius, height, angle }
  })

  const pointer = { x: 0, y: 0 }
  const eased = { x: 0, y: 0, scroll: 0 }
  let scroll = 0
  let turn = 0
  let boost = 0
  let last = performance.now()
  let frame = 0
  let visible = true

  const draw = (now: number) => {
    const delta = Math.min((now - last) / 1000, 0.05)
    last = now
    const ease = still ? 1 : 1 - Math.exp(-delta * 6)
    eased.x += (pointer.x - eased.x) * ease
    eased.y += (pointer.y - eased.y) * ease
    eased.scroll += (scroll - eased.scroll) * ease
    boost *= Math.exp(-delta * 1.6)
    if (!still) turn += delta * (0.28 + boost)
    const time = still ? 0 : now / 1000

    world.rotation.set(eased.y * 0.12, eased.x * 0.28, 0)
    monny.position.y = Math.sin(time * 1.3) * 0.08
    orbit.forEach(({ object, radius, height, angle }, index) => {
      const at = angle + turn + eased.scroll * 2.4
      // ao rolar, a órbita se abre e as peças passam pela câmera
      const reach = radius * (1 + eased.scroll * 0.9)
      object.position.set(
        Math.cos(at) * reach,
        height * (1 + eased.scroll) + Math.sin(time * 0.9 + index * 1.7) * 0.14,
        Math.sin(at) * reach * 0.62,
      )
      object.rotation.set(
        Math.sin(time * 0.6 + index) * 0.3,
        Math.sin(time * 0.5 + index * 2.1) * 0.75 + boost * 0.8,
        Math.sin(time * 0.4 + index * 1.3) * 0.25,
      )
    })
    renderer.render(scene, camera)
  }
  const loop = (now: number) => {
    draw(now)
    frame = requestAnimationFrame(loop)
  }
  /** Só desenha com o topo da página à vista. */
  const refresh = () => {
    cancelAnimationFrame(frame)
    if (still) return draw(performance.now())
    if (!visible || document.hidden) return
    last = performance.now()
    frame = requestAnimationFrame(loop)
  }

  const resize = () => {
    const { clientWidth: width, clientHeight: height } = canvas
    if (!width || !height) return
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
    const across =
      2 * Math.tan((camera.fov * Math.PI) / 360) * camera.position.z
    world.scale.setScalar(Math.min(1, (across * camera.aspect) / 7.7))
    draw(performance.now())
  }
  const move = (event: PointerEvent) => {
    pointer.x = (event.clientX / window.innerWidth) * 2 - 1
    pointer.y = (event.clientY / window.innerHeight) * 2 - 1
  }

  const sizes = new ResizeObserver(resize)
  sizes.observe(canvas)
  const sight = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    refresh()
  })
  sight.observe(canvas)
  document.addEventListener('visibilitychange', refresh)
  if (!still) window.addEventListener('pointermove', move, { passive: true })
  resize()

  return {
    setScroll: (value) => {
      if (!still) scroll = value
    },
    spin: () => {
      boost = Math.min(boost + 5, 9)
    },
    destroy: () => {
      cancelAnimationFrame(frame)
      sizes.disconnect()
      sight.disconnect()
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('pointermove', move)
      dispose(scene)
      room.dispose()
      renderer.dispose()
    },
  }
}
