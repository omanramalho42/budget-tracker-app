const VERTEX = `#version 300 es
in vec2 a;out vec2 v;void main(){v=a*.5+.5;gl_Position=vec4(a,0.,1.);}`

/*
 * Cada pose é uma foto dobrada por até oito alças (`al`: posição e raio; `mv`:
 * quanto desloca, gira e aumenta; `pv`: em volta de que ponto), com piscada e
 * sombra.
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
  float g=mv[i].z*f;vec2 d=(q-pv[i])/(1.+mv[i].w*f);q=pv[i]+vec2(d.x*cos(g)+d.y*sin(g),-d.x*sin(g)+d.y*cos(g))-mv[i].xy*f;}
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

/** [x, y, raio x, raio y, desloca x, desloca y, gira, pivô x, pivô y, aumenta] */
export type Handle = [
  x: number,
  y: number,
  radiusX: number,
  radiusY: number,
  moveX: number,
  moveY: number,
  turn: number,
  pivotX: number,
  pivotY: number,
  grow?: number,
]

export type Pose = {
  /** Tamanho da arte em que as coordenadas foram medidas. */
  w: number
  h: number
  scale: number
  /** Centro do corpo. */
  x: number
  /** [x, y, raio x, raio y] */
  eyes: [number, number, number, number][]
  irises: [number, number][]
  /** Olhos que já estão meio fechados, ou arregalados demais para piscar. */
  unblinking?: boolean
  /** Quanto fica acima do chão, para mostrar o que está embaixo. */
  rise?: number
  /** Balança o corpo de leve. */
  sway?: boolean
  /** Meia largura da sombra no chão. */
  shadow?: number
}

export type PoseMoment = {
  /** Segundos, e há quanto tempo a pose começou. */
  t: number
  age: number
  direction: number
  typing: boolean
  still: boolean
}

/** Onde ele pisa, em pixels a partir do alto do palco, e o tamanho. */
type Place = { scale: number; floor: number }

export const clamp = (value: number, min = 0, max = 1) =>
  Math.min(max, Math.max(min, value))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const ease = (t: number) => t * t * (3 - 2 * t)
const seconds = () => performance.now() / 1000

/** Desenha o Monny em uma pose de cada vez e a mexe. */
export function createPuppet<Name extends string>(
  stage: HTMLElement,
  {
    files,
    poses,
    first,
    later = [],
    handles,
    place,
    still,
    signal,
    targetX = () => 0,
  }: {
    /** Pasta das artes, uma por pose. */
    files: string
    poses: Record<Name, Pose>
    first: Name
    /** Poses que só são baixadas quando `prepare` pede. */
    later?: Name[]
    handles: (name: Name, moment: PoseMoment) => Handle[]
    place: (width: number, height: number) => Place
    /** Pouco movimento: só troca de pose. */
    still: boolean
    signal: AbortSignal
    /** Para que lado do palco ele deve ir, em pixels a partir do meio. */
    targetX?: () => number
  },
) {
  const canvas = document.createElement('canvas')
  canvas.setAttribute('aria-hidden', 'true')
  stage.prepend(canvas)

  let gl: WebGL2RenderingContext | null = null
  let program: WebGLProgram
  let fallback: HTMLImageElement | null = null
  const locations: Record<string, WebGLUniformLocation | null> = {}
  const textures: Partial<
    Record<Name, { texture: WebGLTexture; w: number; h: number }>
  > = {}
  let width = 1
  let height = 1
  let scale = 1
  let floor = 0
  let current = first
  let previous: Name | null = null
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

  /** Leva um ponto da arte para a posição dentro do palco. */
  function point(name: Name, x: number, y: number, dx = bodyX) {
    const pose = poses[name]
    return [
      width / 2 + dx + (x - pose.x) * pose.scale * scale,
      floor + ((y - pose.h) * pose.scale - (pose.rise ?? 0)) * scale,
    ] as const
  }

  function setPose(name: Name, side = 0) {
    direction = side
    poseAt = seconds()
    if (name === current) return
    previous = current
    current = name
    changedAt = seconds()
    squashSpeed -= still ? 0 : 2.2
    if (fallback) fallback.src = `${files}/${name}.webp`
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
    ;({ scale, floor } = place(width, height))
    gl?.viewport(0, 0, canvas.width, canvas.height)
  }

  const at = (name: string) =>
    (locations[name] ??= gl!.getUniformLocation(program, name))
  const set = (name: string, a: number, b?: number) =>
    b === undefined ? gl!.uniform1f(at(name), a) : gl!.uniform2f(at(name), a, b)

  function paint(name: Name, t: number, alpha: number, lift: number) {
    const pose = poses[name]
    const image = textures[name]
    if (!image) return
    const area = new Float32Array(32)
    const move = new Float32Array(32)
    const pivot = new Float32Array(16)
    handles(name, { t, age: t - poseAt, direction, typing, still })
      .slice(0, 8)
      .forEach(([x, y, rx, ry, dx, dy, turn, px, py, grow = 0], i) => {
        area.set([x, y, rx, ry], i * 4)
        move.set([dx, dy, turn, grow], i * 4)
        pivot.set([px, py], i * 2)
      })
    gl!.uniform4fv(at('al'), area)
    gl!.uniform4fv(at('mv'), move)
    gl!.uniform2fv(at('pv'), pivot)
    gl!.uniform4fv(at('olho'), pose.eyes.flat())
    set('anc', pose.x, pose.h)
    set('tam', pose.w, pose.h)
    set('e', pose.scale)
    set('tex', image.w, image.h)
    set('alfa', alpha)
    set('alto', lift + (pose.rise ?? 0))
    set('sombra', 0)
    const blink = t % 3.9
    set(
      'pisca',
      !still && !pose.unblinking && blink < 0.17
        ? Math.sin((Math.PI * blink) / 0.17)
        : 0,
    )
    gl!.bindTexture(gl!.TEXTURE_2D, image.texture)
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
    set('pe', width / 2 + bodyX, floor)
    set('esc', scale)
    set('gira', poses[current].sway && !still ? Math.sin(t * 2.4) * 0.012 : 0)
    set('sq', 1 / Math.sqrt(y), y)
    set('alto', lift / 60)
    const shadow = poses[current].shadow ?? 150
    if (shadow) {
      set('sombra', shadow * (1 - lift / 200))
      gl!.drawArrays(gl!.TRIANGLES, 0, 3)
    }
    const fade = clamp((t - changedAt) / 0.09)
    if (fade < 1 && previous) paint(previous, t, 1 - fade * fade, lift)
    paint(current, t, previous ? Math.min(1, fade * 1.6) : 1, lift)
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

  async function fetchPoses(context: WebGL2RenderingContext, names: Name[]) {
    const { TEXTURE_2D } = context
    await Promise.all(
      names.map(async (name) => {
        const image = new Image()
        image.src = `${files}/${name}.webp`
        await image.decode()
        if (signal.aborted || textures[name]) return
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
    await fetchPoses(
      context,
      (Object.keys(poses) as Name[]).filter((name) => !later.includes(name)),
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
    fallback.src = `${files}/${current}.webp`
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
  const ready = load()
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
    canvas,
    /** As artes já estão prontas, ou desistiu do WebGL. */
    ready,
    point,
    /** Baixa as poses de `later`. */
    async prepare() {
      await ready
      if (gl) await fetchPoses(gl, later)
    },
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
