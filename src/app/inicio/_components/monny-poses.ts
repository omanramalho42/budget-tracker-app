const FILES = '/monny/conversa'

export type PoseName =
  | 'aviso'
  | 'susto'
  | 'digitaA'
  | 'digitaB'
  | 'guarda'
  | 'espera'
  | 'fim'

type Pose = {
  /** Tamanho da arte em que as coordenadas foram medidas. */
  w: number
  h: number
  scale: number
  /** Centro do corpo. */
  x: number
  /** [x, y, raio x, raio y] */
  eyes: [number, number, number, number][]
  irises: [number, number][]
}

export const POSES: Record<PoseName, Pose> = {
  aviso: {
    w: 394,
    h: 445,
    scale: 1,
    x: 195,
    eyes: [
      [183, 147, 35, 37],
      [252, 150, 28, 34],
    ],
    irises: [
      [192, 159],
      [248, 161],
    ],
  },
  susto: {
    w: 451,
    h: 438,
    scale: 1.02,
    x: 235,
    eyes: [
      [182, 131, 27, 35],
      [250, 135, 31, 31],
    ],
    irises: [
      [185, 139],
      [236, 146],
    ],
  },
  digitaA: {
    w: 331,
    h: 453,
    scale: 1,
    x: 160,
    eyes: [
      [149, 142, 31, 34],
      [222, 144, 24, 30],
    ],
    irises: [
      [159, 152],
      [219, 154],
    ],
  },
  digitaB: {
    w: 325,
    h: 457,
    scale: 0.99,
    x: 172,
    eyes: [
      [110, 150, 24, 31],
      [181, 146, 32, 32],
    ],
    irises: [
      [112, 161],
      [169, 160],
    ],
  },
  guarda: {
    w: 639,
    h: 760,
    scale: 0.585,
    x: 324,
    eyes: [
      [263, 242, 52, 55],
      [398, 257, 51, 54],
    ],
    irises: [
      [277, 261],
      [383, 273],
    ],
  },
  espera: {
    w: 1854,
    h: 1495,
    scale: 0.295,
    x: 915,
    eyes: [
      [802, 490, 97, 100],
      [1071, 538, 98, 100],
    ],
    irises: [
      [825, 512],
      [1042, 540],
    ],
  },
  fim: {
    w: 1863,
    h: 1392,
    scale: 0.275,
    x: 958,
    eyes: [
      [768, 521, 100, 112],
      [1013, 563, 101, 112],
    ],
    irises: [
      [787, 540],
      [1010, 575],
    ],
  },
}

const VERTEX = `#version 300 es
in vec2 a;out vec2 v;void main(){v=a*.5+.5;gl_Position=vec4(a,0.,1.);}`

/*
 * Cada pose é uma foto dobrada por até oito alças (`al`: posição e raio; `mv`:
 * quanto desloca e gira; `pv`: em volta de que ponto), com piscada e sombra.
 */
const FRAGMENT = `#version 300 es
precision highp float;
in vec2 v;out vec4 o;
uniform sampler2D img;uniform vec2 tela,pe,sq,anc,tam,tex;uniform float esc,e,gira,pisca,alfa,sombra,alto;
uniform vec4 al[8],mv[8],olho[2];uniform vec2 pv[8];
void main(){
 vec2 s=vec2(v.x,1.-v.y)*tela;
 if(sombra>0.){vec2 d=(s-pe)/(vec2(sombra,sombra*.13)*esc);float m=smoothstep(1.,.35,length(d))*mix(.5,.2,alto);o=vec4(vec3(.07,.02,.2)*m,m);return;}
 vec2 p=(s-pe)/esc;p.y+=alto;p/=sq;float cs=cos(gira),sn=sin(gira);p=vec2(p.x*cs+p.y*sn,-p.x*sn+p.y*cs);
 vec2 q0=p/e+anc,q=q0;
 for(int i=0;i<8;i++){if(al[i].z<=0.)continue;float r=length((q0-al[i].xy)/al[i].zw);float f=1.-smoothstep(.35,1.,r);if(f<=0.)continue;
  float g=mv[i].z*f;vec2 d=q-pv[i];q+=vec2(d.x*cos(g)+d.y*sin(g),-d.x*sin(g)+d.y*cos(g))-d-mv[i].xy*f;}
 vec2 u=(q*(tex.y-8.)/tam.y+4.)/tex;
 if(u.x<0.||u.y<0.||u.x>1.||u.y>1.){o=vec4(0.);return;}
 vec4 k=texture(img,u);
 if(pisca>0.)for(int i=0;i<2;i++){vec2 d=(q-olho[i].xy)/olho[i].zw;float m=dot(d,d);if(m>1.15)continue;
  float corte=mix(-1.1,1.1,pisca),t=1.-smoothstep(corte-.04,corte+.04,d.y);
  vec3 c=mix(vec3(.40,.20,.64),vec3(.56,.33,.80),smoothstep(-.9,.4,d.y))*(1.-.25*m);
  c=mix(c,vec3(.14,.06,.25),(1.-smoothstep(.05,.13,abs(d.y-corte)))*.9);
  k.rgb=mix(k.rgb,c*k.a,t*(1.-smoothstep(1.,1.14,m)));}
 o=k*alfa;
}`

/** [x, y, raio x, raio y, desloca x, desloca y, gira, pivô x, pivô y] */
type Handle = [
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
]

const clamp = (value: number, min = 0, max = 1) =>
  Math.min(max, Math.max(min, value))
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const ease = (t: number) => t * t * (3 - 2 * t)
const seconds = () => performance.now() / 1000

/** Desenha o Monny em uma das poses da conversa e as mexe. */
export function createMonny(
  stage: HTMLElement,
  {
    still,
    signal,
    targetX,
  }: {
    /** Pouco movimento: só troca de pose. */
    still: boolean
    signal: AbortSignal
    /** Para que lado do palco ele deve ir, em pixels a partir do meio. */
    targetX: () => number
  },
) {
  const canvas = document.createElement('canvas')
  canvas.setAttribute('aria-hidden', 'true')
  stage.prepend(canvas)

  let gl: WebGL2RenderingContext | null = null
  let program: WebGLProgram
  let fallback: HTMLImageElement | null = null
  const locations: Record<string, WebGLUniformLocation | null> = {}
  const textures = {} as Record<
    PoseName,
    { texture: WebGLTexture; w: number; h: number }
  >
  let width = 1
  let height = 1
  let scale = 1
  let current: PoseName = 'espera'
  let previous: PoseName | null = null
  let changedAt = -9
  let poseAt = 0
  let direction = 0
  let typing = false
  let happyAt = -9
  let squash = 0
  let squashSpeed = 0
  let bodyX = 0
  let leap = { at: -9, height: 0, length: 1 }
  let visible = false
  let last = 0
  let frame = 0
  const wide = () => innerWidth > 860

  /** Leva um ponto da arte para a posição dentro do palco. */
  function point(name: PoseName, x: number, y: number, dx = bodyX) {
    const pose = POSES[name]
    return [
      width / 2 + dx + (x - pose.x) * pose.scale * scale,
      height - 18 * scale + (y - pose.h) * pose.scale * scale,
    ] as const
  }

  function setPose(name: PoseName, side = 0) {
    direction = side
    poseAt = seconds()
    if (name === current) return
    previous = current
    current = name
    changedAt = seconds()
    squashSpeed -= still ? 0 : 2.2
    if (fallback) fallback.src = `${FILES}/${name}.webp`
    else if (still && gl) requestAnimationFrame(tick)
  }

  function jump(size: number, length: number) {
    if (!still) leap = { at: seconds(), height: size, length }
  }

  function measure() {
    const ratio = Math.min(devicePixelRatio || 1, 2)
    width = stage.clientWidth
    height = stage.clientHeight
    canvas.width = Math.round(width * ratio)
    canvas.height = Math.round(height * ratio)
    scale = Math.min((height * 0.84) / 455, width / 556)
    gl?.viewport(0, 0, canvas.width, canvas.height)
  }

  function handles(name: PoseName, t: number): Handle[] {
    const { sin, PI, abs } = Math
    const age = t - poseAt
    const list: Handle[] = []
    const tap = typing ? Math.max(0, sin(t * 21)) : 0
    const sway = typing ? sin(t * 10.5) * 0.02 : 0
    const mouth = typing ? sin(t * 9) * 3 : 0
    if (name === 'aviso') {
      const buzz = clamp(age * 4) * (age < 1.3 ? 1 : 0)
      list.push(
        [
          266,
          286,
          62,
          58,
          sin(t * 71) * 3.2 * buzz,
          sin(t * 83) * 2.6 * buzz,
          sin(t * 63) * 0.1 * buzz,
          266,
          300,
        ],
        [335, 140, 75, 95, 0, 0, sin(t * 15) * 0.045, 345, 215],
        [40, 320, 60, 110, 0, 0, sin(t * 3) * 0.05, 75, 230],
      )
    }
    if (name === 'susto')
      list.push(
        [45, 150, 95, 90, 0, 0, sin(t * 34) * 0.13, 100, 215],
        [402, 205, 90, 85, 0, 0, -sin(t * 34 + 1) * 0.13, 345, 255],
        [65, 362, 100, 75, 0, 0, sin(t * 26) * 0.1, 140, 360],
        [205, 215, 80, 50, 0, sin(t * 40) * 2.5, 0, 0, 0],
      )
    if (name === 'digitaA')
      list.push(
        [190, 295, 62, 48, tap * 7, tap * 7, 0, 0, 0],
        [275, 290, 70, 75, -tap * 1.5, sin(t * 2) * 2, sway, 275, 320],
        [176, 232, 85, 34, 0, mouth, 0, 0, 0],
      )
    if (name === 'digitaB')
      list.push(
        [140, 292, 58, 46, -tap * 7, tap * 7, 0, 0, 0],
        [62, 290, 68, 75, tap * 1.5, sin(t * 2) * 2, -sway, 62, 320],
        [160, 232, 85, 34, 0, mouth, 0, 0, 0],
      )
    if (name === 'guarda') {
      // tira o celular do pelo (-1) ou guarda de volta (1)
      const out = direction < 0
      const k = ease(clamp(age / (out ? 0.6 : 0.95)))
      list.push([
        205,
        488,
        175,
        98,
        out ? mix(6, -8, k) : mix(-8, 8, k),
        still ? 0 : out ? mix(24, -22, k) : mix(-22, 28, k),
        still ? 0 : out ? mix(0.05, -0.1, k) : mix(-0.1, 0.06, k),
        120,
        470,
      ])
      if (!out)
        list.push([
          470,
          510,
          110,
          120,
          0,
          -abs(sin(clamp((age - 0.85) / 0.4) * PI * 2)) * 22,
          0,
          0,
          0,
        ])
    }
    if (name === 'espera')
      list.push(
        [110, 680, 330, 230, 0, 0, sin(t * 2.1) * 0.07, 420, 860],
        [1720, 780, 330, 230, 0, 0, -sin(t * 2.1 + 0.6) * 0.07, 1420, 900],
      )
    if (name === 'fim') {
      const waving = age < 3.2
      list.push(
        [
          190,
          540,
          330,
          330,
          0,
          0,
          sin(t * (waving ? 9 : 3)) * 0.15 * (waving ? 1 : 0.35),
          350,
          860,
        ],
        [1600, 740, 230, 200, 0, 0, sin(t * 3) * 0.12, 1480, 900],
      )
    }
    // os olhos seguem o que importa: a conversa, ou o celular na mão
    const pose = POSES[name]
    const reach = pose.eyes[0][2] * 0.13
    let look = [0, 0]
    if (name === 'espera' || name === 'fim')
      look = [
        reach * (wide() ? 1.2 : 0.1) + sin(t * 0.7) * reach * 0.5,
        reach * (wide() ? 0.1 : 1.1),
      ]
    else if (typing)
      look = [name === 'digitaA' ? reach * 0.8 : -reach * 0.8, reach * 0.8]
    if (look[0] || look[1])
      pose.irises.forEach(([x, y], i) =>
        list.push([
          x,
          y,
          pose.eyes[i][2] * 0.95,
          pose.eyes[i][3] * 0.9,
          look[0],
          look[1],
          0,
          0,
          0,
        ]),
      )
    return list
  }

  const at = (name: string) =>
    (locations[name] ??= gl!.getUniformLocation(program, name))
  const set = (name: string, a: number, b?: number) =>
    b === undefined ? gl!.uniform1f(at(name), a) : gl!.uniform2f(at(name), a, b)

  function paint(name: PoseName, t: number, alpha: number) {
    const pose = POSES[name]
    const area = new Float32Array(32)
    const move = new Float32Array(32)
    const pivot = new Float32Array(16)
    if (!still || name === 'guarda')
      handles(name, t)
        .slice(0, 8)
        .forEach((handle, i) => {
          area.set(handle.slice(0, 4), i * 4)
          move.set(handle.slice(4, 7), i * 4)
          pivot.set(handle.slice(7), i * 2)
        })
    gl!.uniform4fv(at('al'), area)
    gl!.uniform4fv(at('mv'), move)
    gl!.uniform2fv(at('pv'), pivot)
    gl!.uniform4fv(at('olho'), pose.eyes.flat())
    set('anc', pose.x, pose.h)
    set('tam', pose.w, pose.h)
    set('e', pose.scale)
    set('tex', textures[name].w, textures[name].h)
    set('alfa', alpha)
    set('sombra', 0)
    const blink = t % 3.9
    set(
      'pisca',
      !still && name !== 'susto' && blink < 0.17
        ? Math.sin((Math.PI * blink) / 0.17)
        : 0,
    )
    gl!.bindTexture(gl!.TEXTURE_2D, textures[name].texture)
    gl!.drawArrays(gl!.TRIANGLES, 0, 3)
  }

  function draw(t: number, dt: number) {
    for (let i = 0; i < 4; i++) {
      squashSpeed += ((-squash * 420 - squashSpeed * 17) * dt) / 4
      squash += (squashSpeed * dt) / 4
    }
    const k = clamp((t - leap.at) / leap.length)
    const lift = k < 1 ? 4 * leap.height * k * (1 - k) : 0
    if (k >= 1 && leap.height) {
      squashSpeed -= leap.height * 0.045
      leap.height = 0
    }
    bodyX += (targetX() - bodyX) * (still ? 1 : 1 - Math.exp(-dt * 9))
    const breath = still ? 0 : Math.sin(t * 2.3) * 0.008
    const joyAge = t - happyAt
    const joy =
      joyAge < 0.9 && !still
        ? Math.abs(Math.sin(joyAge * 10)) * 0.03 * (1 - joyAge / 0.9)
        : 0
    const y =
      1 + squash + breath + joy + (k < 1 ? 0.05 * Math.sin(Math.PI * k) : 0)
    gl!.clearColor(0, 0, 0, 0)
    gl!.clear(gl!.COLOR_BUFFER_BIT)
    set('tela', width, height)
    set('pe', width / 2 + bodyX, height - 18 * scale)
    set('esc', scale)
    set('gira', current === 'aviso' && !still ? Math.sin(t * 2.4) * 0.012 : 0)
    set('sq', 1 / Math.sqrt(y), y)
    set('alto', lift / 60)
    set('sombra', (current === 'fim' ? 215 : 150) * (1 - lift / 200))
    gl!.drawArrays(gl!.TRIANGLES, 0, 3)
    set('alto', lift)
    const fade = clamp((t - changedAt) / 0.09)
    if (fade < 1 && previous) paint(previous, t, 1 - fade * fade)
    paint(current, t, previous ? Math.min(1, fade * 1.6) : 1)
  }

  function tick() {
    if (signal.aborted || !visible || !gl) return
    const t = seconds()
    const dt = Math.min(0.05, t - last)
    last = t
    draw(t, dt)
    // parado, só há o que desenhar enquanto uma pose troca com a outra
    if (!still || t - changedAt < 1.4) {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(tick)
    }
  }

  async function load() {
    const context = canvas.getContext('webgl2', {
      premultipliedAlpha: true,
      antialias: false,
    })
    if (!context) throw new Error('sem WebGL2')
    const shader = (type: number, source: string) => {
      const compiled = context.createShader(type)!
      context.shaderSource(compiled, source)
      context.compileShader(compiled)
      if (!context.getShaderParameter(compiled, context.COMPILE_STATUS))
        throw new Error(context.getShaderInfoLog(compiled) ?? 'shader')
      return compiled
    }
    program = context.createProgram()!
    context.attachShader(program, shader(context.VERTEX_SHADER, VERTEX))
    context.attachShader(program, shader(context.FRAGMENT_SHADER, FRAGMENT))
    context.linkProgram(program)
    if (!context.getProgramParameter(program, context.LINK_STATUS))
      throw new Error(context.getProgramInfoLog(program) ?? 'programa')
    context.useProgram(program)
    context.bindBuffer(context.ARRAY_BUFFER, context.createBuffer())
    context.bufferData(
      context.ARRAY_BUFFER,
      new Float32Array([-1, -1, 3, -1, -1, 3]),
      context.STATIC_DRAW,
    )
    const corner = context.getAttribLocation(program, 'a')
    context.enableVertexAttribArray(corner)
    context.vertexAttribPointer(corner, 2, context.FLOAT, false, 0, 0)
    context.enable(context.BLEND)
    context.blendFunc(context.ONE, context.ONE_MINUS_SRC_ALPHA)
    context.pixelStorei(context.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
    const { TEXTURE_2D } = context
    await Promise.all(
      (Object.keys(POSES) as PoseName[]).map(async (name) => {
        const image = new Image()
        image.src = `${FILES}/${name}.webp`
        await image.decode()
        if (signal.aborted) return
        const texture = context.createTexture()!
        context.bindTexture(TEXTURE_2D, texture)
        context.texImage2D(
          TEXTURE_2D,
          0,
          context.RGBA,
          context.RGBA,
          context.UNSIGNED_BYTE,
          image,
        )
        context.generateMipmap(TEXTURE_2D)
        context.texParameteri(
          TEXTURE_2D,
          context.TEXTURE_MIN_FILTER,
          context.LINEAR_MIPMAP_LINEAR,
        )
        for (const wrap of [context.TEXTURE_WRAP_S, context.TEXTURE_WRAP_T])
          context.texParameteri(TEXTURE_2D, wrap, context.CLAMP_TO_EDGE)
        textures[name] = {
          texture,
          w: image.naturalWidth,
          h: image.naturalHeight,
        }
      }),
    )
    if (signal.aborted) return
    gl = context
    measure()
  }

  /** Sem WebGL, as mesmas poses aparecem como imagem. */
  function giveUp() {
    if (signal.aborted || fallback) return
    gl = null
    canvas.remove()
    fallback = new Image()
    fallback.alt = ''
    fallback.src = `${FILES}/${current}.webp`
    stage.prepend(fallback)
  }

  measure()
  canvas.addEventListener('webglcontextlost', giveUp, { signal })
  const wake = () => {
    last = seconds()
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(tick)
  }
  const resize = new ResizeObserver(() => {
    measure()
    if (still) wake()
  })
  resize.observe(stage)
  const watcher = new IntersectionObserver((entries) => {
    visible = entries[entries.length - 1].isIntersecting
    if (visible) wake()
  })
  watcher.observe(stage)
  load()
    .then(wake)
    .catch((error) => {
      console.warn('Animação da conversa indisponível', error)
      giveUp()
    })
  signal.addEventListener('abort', () => {
    cancelAnimationFrame(frame)
    resize.disconnect()
    watcher.disconnect()
    canvas
      .getContext('webgl2')
      ?.getExtension('WEBGL_lose_context')
      ?.loseContext()
    canvas.remove()
    fallback?.remove()
  })

  return {
    point,
    setPose,
    jump,
    /** Dedos batendo no celular, no ritmo das letras. */
    setTyping: (on: boolean) => {
      typing = on
    },
    cheer: () => {
      happyAt = seconds()
    },
  }
}
