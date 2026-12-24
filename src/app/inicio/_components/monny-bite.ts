import { playSound } from './sounds'

const FILES = '/monny/mordida'
/** Tamanho da arte do Monny, em pixels. */
const ART = { width: 1703, height: 1526 }

const VERTEX = `#version 300 es
in vec2 a;out vec2 v;void main(){v=a*.5+.5;gl_Position=vec4(a,0.,1.);}`

/*
 * Fecha a boca deformando a própria foto. `curva` guarda, para cada coluna, o
 * lábio de cima e o de baixo; `c` vai de aberta (negativo) a fechada (1). A
 * parte de baixo do rosto sobe com a mandíbula e a barba estica até o peito.
 */
const FRAGMENT = `#version 300 es
precision highp float;precision highp sampler2D;
in vec2 v;out vec4 o;
uniform sampler2D corpo,dentro,presa,letra,curva,mic;
uniform vec2 tam,centro,ancora,sq,olhar;uniform float esc,c,lod,pisca,tx,ty,ts,tr,alfa;
const vec2 T=vec2(${ART.width}.,${ART.height}.);
vec4 cv(float x,int r){x=clamp(x-.5,0.,T.x-1.001);int i=int(x);vec4 A=texelFetch(curva,ivec2(i,r),0),B=texelFetch(curva,ivec2(i+1,r),0);
 vec2 p=vec2(A.r*255.*256.+A.g*255.,A.b*255.*256.+A.a*255.)/32.,q=vec2(B.r*255.*256.+B.g*255.,B.b*255.*256.+B.a*255.)/32.;return vec4(mix(p,q,fract(x)),0.,0.);}
vec4 pega(vec2 p){if(p.x<0.||p.y<0.||p.x>T.x||p.y>T.y)return vec4(0.);return textureLod(corpo,p/T,lod);}
vec4 olho(vec4 k,vec2 p,vec2 e,vec2 r,float g){
 vec2 d=p-e;float s=sin(g),q=cos(g);d=vec2(d.x*q+d.y*s,-d.x*s+d.y*q)/r;float m=dot(d,d);if(m>1.12||pisca<=0.)return k;
 float corte=mix(-1.15,1.2,pisca);float borda=1.-smoothstep(1.02,1.1,m);
 vec3 cor=mix(vec3(.47,.28,.68),vec3(.60,.40,.82),smoothstep(-.9,.2,d.y))*(1.-.35*m*m);
 cor=mix(cor,pega(p+vec2(0.,520.)).rgb*(1.12-.3*m),.6);
 float fecho=smoothstep(.85,1.,pisca)*(1.-smoothstep(.0,.07,abs(d.y-.62+.42*d.x*d.x)))*(1.-smoothstep(.72,.86,abs(d.x)));cor=mix(cor,vec3(.13,.05,.22),fecho*.95);
 float t=1.-smoothstep(corte-.02,corte+.02,d.y);float linha=smoothstep(.1,.0,abs(d.y-corte));cor=mix(cor,vec3(.17,.08,.27),linha*.85);
 t=max(t,linha*step(d.y,corte+.08));return vec4(mix(k.rgb,cor,t*borda),k.a);}
void main(){
 vec2 s=vec2(v.x,1.-v.y)*tam;vec2 p=(s-tam*.5)/esc+centro;
 p=ancora+(p-ancora)/sq;
 vec2 ul=cv(p.x,0).xy;float U=ul.x,L=ul.y,gap=L-U,gb=cv(p.x,1).x;
 float d=c*gap,yl=L-d,aa=.75/esc;vec4 k;
 bool naBoca=gap>.5;
 // fonte da mandíbula, com a barba esticando até sumir o deslocamento
 float y=p.y+d;for(int i=0;i<16;i++){float t=clamp((y-L)/440.,0.,1.);float f=1.-t*t*(3.-2.*t);y=mix(y,p.y+c*mix(gap,gb,smoothstep(0.,.3,t))*f,.8);}
 vec4 baixo=pega(vec2(p.x,max(y,L)));
 vec4 cima=pega(p);
 cima=olho(cima,p,vec2(680.,514.),vec2(101.,113.),-.1);cima=olho(cima,p,vec2(950.,545.),vec2(99.,111.),-.08);
 float h=yl-U;
 if(p.y<U||!naBoca&&p.y<L)k=cima;
 else k=baixo;
 if(naBoca&&h>0.){
  float m=smoothstep(U-aa,U+aa,p.y)*(1.-smoothstep(yl-aa,yl+aa,p.y));
  if(m>0.){
   float r=clamp((p.y-U)/h,0.,1.);
   vec2 q=vec2(p.x+olhar.x*.5,U+r*gap+olhar.y*.5);
   vec3 b=texture(dentro,(q-vec2(500.,600.))/vec2(610.,360.)).rgb;
   b*=mix(.62,1.,smoothstep(0.,.35,r));
   vec2 l=(p-vec2(tx,ty)-olhar*1.4)/ts;float sr=sin(tr),cr=cos(tr);l=vec2(l.x*cr+l.y*sr,-l.x*sr+l.y*cr);
   vec2 u=l/vec2(480.,330.)+.5;
   vec2 us=u-vec2(.008,.03);
   if(all(greaterThan(us,vec2(0.)))&&all(lessThan(us,vec2(1.))))b*=1.-.55*texture(letra,us).a*alfa;
   if(all(greaterThan(u,vec2(0.)))&&all(lessThan(u,vec2(1.)))){vec4 w=texture(letra,u)*alfa;b=b*(1.-w.a)+w.rgb;}
   b*=mix(.45,1.,smoothstep(0.,26.,p.y-U));
   k=mix(k,vec4(b,1.),m);
  }
 }
 vec2 f=(p-vec2(500.,600.)-olhar*-.15)/vec2(610.,360.);
 if(all(greaterThan(f,vec2(0.)))&&all(lessThan(f,vec2(1.)))){vec4 w=texture(presa,f);k=k*(1.-w.a)+w;}
 vec2 g=(p-vec2(1020.,680.))/vec2(230.,220.);
 if(all(greaterThan(g,vec2(0.)))&&all(lessThan(g,vec2(1.)))){vec4 w=textureLod(mic,g,lod);k=k*(1.-w.a)+w;}
 o=k;
}`

const clamp = (value: number, min = 0, max = 1) =>
  Math.min(max, Math.max(min, value))
/** Quanto de `p` já passou entre `a` e `b`, de 0 a 1. */
const range = (p: number, a: number, b: number) => clamp((p - a) / (b - a))
const ease = (t: number) => t * t * (3 - 2 * t)
const mix = (a: number, b: number, t: number) => a + (b - a) * t

/** Boca em cada ponto da rolagem: negativo abre mais, 1 fecha. */
const MOUTH = [
  [0, -0.62],
  [0.3, -0.62],
  [0.42, -0.86],
  [0.5, 1],
  [0.55, 1],
  [0.59, 0.62],
  [0.63, 1],
  [0.67, 0.66],
  [0.71, 1],
  [0.75, 0.74],
  [0.79, 1],
  [1, 1],
]
function mouthAt(p: number) {
  for (let i = 1; i < MOUTH.length; i++) {
    const [start, from] = MOUTH[i - 1]
    const [end, to] = MOUTH[i]
    if (p <= end) return mix(from, to, ease((p - start) / (end - start)))
  }
  return 1
}

/** Posição na tela (0 a 1), profundidade, inclinação e quando é engolido. */
export const PAPERS = [
  { x: 0.13, y: 0.24, depth: 1.15, tilt: -11, at: 0.07 },
  { x: 0.87, y: 0.2, depth: 1, tilt: 9, at: 0.1 },
  { x: 0.1, y: 0.74, depth: 1.3, tilt: 8, at: 0.14 },
  { x: 0.89, y: 0.72, depth: 1.2, tilt: -8, at: 0.18 },
]

/** Som em cada ponto da rolagem, só na descida. */
const SOUNDS = [
  ...PAPERS.map(({ at }) => [at + 0.15, 'slurp'] as const),
  [0.38, 'whoosh'],
  [0.485, 'chomp'],
  [0.62, 'chew'],
  [0.7, 'chew'],
  [0.78, 'chew'],
  [0.82, 'gulp'],
] as const

const YELLOW = ['#fff3a0', '#ffc928', '#b8560f']
const RED = ['#ff9a7a', '#f0384a', '#8d1226']

/** As três linhas dentro da boca, em letra de desenho animado. */
function lettering(words: string[], font: string) {
  const canvas = document.createElement('canvas')
  canvas.width = 1440
  canvas.height = 990
  const pen = canvas.getContext('2d')!
  pen.textAlign = 'center'
  pen.lineJoin = 'round'
  const lines = [
    { y: 285, size: 235, gap: 8, arc: 30, width: 760, colors: YELLOW },
    { y: 575, size: 250, gap: 4, arc: 70, width: 1300, colors: YELLOW },
    { y: 890, size: 300, gap: 10, arc: 30, width: 860, colors: RED },
  ]
  lines.forEach(({ y, gap, arc, width, colors, ...line }, index) => {
    const letters = Array.from(words[index].toUpperCase())
    const measure = (size: number) => {
      pen.font = `${size}px ${font}`
      return letters.map((letter) => pen.measureText(letter).width + gap)
    }
    const total = (sizes: number[]) => sizes.reduce((sum, one) => sum + one, 0)
    // palavra maior que a linha encolhe até caber na boca
    const size = line.size * Math.min(1, width / total(measure(line.size)))
    const widths = measure(size)
    for (const layer of ['outline', 'shade', 'face'] as const) {
      let left = 720 - total(widths) / 2
      letters.forEach((letter, i) => {
        const x = left + widths[i] / 2
        const side = (x - 720) / 500
        const odd = i % 2 ? 1 : -1
        pen.save()
        pen.translate(x, y - arc * side * side + odd * 7)
        pen.rotate(-side * arc * 0.0032 + odd * 0.045)
        if (layer === 'outline') {
          pen.strokeStyle = '#2a0716'
          pen.lineWidth = 54
          pen.strokeText(letter, 0, 12)
        } else if (layer === 'shade') {
          pen.fillStyle = colors[2]
          pen.fillText(letter, 0, 16)
          pen.fillText(letter, 0, 9)
        } else {
          const face = pen.createLinearGradient(0, -size * 0.75, 0, 0)
          face.addColorStop(0, colors[0])
          face.addColorStop(1, colors[1])
          pen.fillStyle = face
          pen.fillText(letter, 0, 0)
        }
        pen.restore()
        left += widths[i]
      })
    }
  })
  return canvas
}

function loadImage(name: string) {
  const image = new Image()
  image.src = `${FILES}/${name}.webp`
  return image.decode().then(() => image)
}
async function loadLips() {
  const response = await fetch(`${FILES}/curva.bin`)
  if (!response.ok) throw new Error(`curva.bin: ${response.status}`)
  return new Uint8Array(await response.arrayBuffer())
}

function createProgram(gl: WebGL2RenderingContext) {
  const program = gl.createProgram()!
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(shader) ?? 'shader')
    }
    gl.attachShader(program, shader)
  }
  gl.linkProgram(program)
  gl.useProgram(program)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 3, -1, -1, 3]),
    gl.STATIC_DRAW,
  )
  const corner = gl.getAttribLocation(program, 'a')
  gl.enableVertexAttribArray(corner)
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0)
  return program
}

export type BiteParts = {
  section: HTMLElement
  stage: HTMLElement
  /** Recebe o canvas, criado aqui e removido no fim. */
  screen: HTMLElement
  papers: HTMLElement[]
  crumbs: HTMLElement[]
  chomp: HTMLElement
  ending: HTMLElement
  hint: HTMLElement
}

/** Liga a cena à rolagem. Devolve a função que desliga tudo. */
export async function startBite(
  parts: BiteParts,
  {
    words,
    font,
    signal,
    onLost,
  }: {
    words: string[]
    font: string
    signal: AbortSignal
    onLost: () => void
  },
) {
  const { section, stage, screen, papers, crumbs, chomp, ending, hint } = parts
  const [body, inner, fang, mic, lips] = await Promise.all([
    loadImage('body'),
    loadImage('inner'),
    loadImage('fang'),
    loadImage('mic'),
    loadLips(),
    // sem a letra de desenho, a cena continua com a do aparelho
    document.fonts.load(`100px ${font}`, words.join('')).catch(() => []),
  ])
  if (signal.aborted) return

  const canvas = document.createElement('canvas')
  canvas.className = 'block size-full'
  const gl = canvas.getContext('webgl2', { antialias: false })
  if (!gl) throw new Error('WebGL2 indisponível')
  const program = createProgram(gl)

  function texture(
    unit: number,
    name: string,
    source: TexImageSource | Uint8Array,
  ) {
    const data = source instanceof Uint8Array
    gl!.activeTexture(gl!.TEXTURE0 + unit)
    gl!.bindTexture(gl!.TEXTURE_2D, gl!.createTexture())
    gl!.pixelStorei(gl!.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !data)
    const format = [gl!.RGBA, gl!.UNSIGNED_BYTE] as const
    if (data) {
      const size = [ART.width, 2, 0] as const
      gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA, ...size, ...format, source)
    } else {
      gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA, ...format, source)
      gl!.generateMipmap(gl!.TEXTURE_2D)
    }
    for (const [key, value] of [
      [gl!.TEXTURE_MIN_FILTER, data ? gl!.NEAREST : gl!.LINEAR_MIPMAP_LINEAR],
      [gl!.TEXTURE_MAG_FILTER, data ? gl!.NEAREST : gl!.LINEAR],
      [gl!.TEXTURE_WRAP_S, gl!.CLAMP_TO_EDGE],
      [gl!.TEXTURE_WRAP_T, gl!.CLAMP_TO_EDGE],
    ]) {
      gl!.texParameteri(gl!.TEXTURE_2D, key, value)
    }
    gl!.uniform1i(gl!.getUniformLocation(program, name), unit)
  }
  texture(0, 'corpo', body)
  texture(1, 'dentro', inner)
  texture(2, 'presa', fang)
  texture(3, 'letra', lettering(words, font))
  texture(4, 'curva', lips)
  texture(5, 'mic', mic)

  const uniforms = new Map<string, WebGLUniformLocation | null>()
  function set(name: string, x: number, y?: number) {
    if (!uniforms.has(name)) {
      uniforms.set(name, gl!.getUniformLocation(program, name))
    }
    const at = uniforms.get(name)!
    if (y === undefined) gl!.uniform1f(at, x)
    else gl!.uniform2f(at, x, y)
  }

  let width = 0
  let height = 0
  let ratio = 1
  let target = 0
  let current = 0
  const mouse = { x: 0, y: 0 }
  const look = { x: 0, y: 0 }

  function measure() {
    width = stage.clientWidth
    height = stage.clientHeight
    // telas muito grandes ou densas desenham em menos pixels
    ratio = Math.min(
      devicePixelRatio || 1,
      2,
      Math.sqrt(3_200_000 / (width * height)),
    )
    canvas.width = Math.round(width * ratio)
    canvas.height = Math.round(height * ratio)
    gl!.viewport(0, 0, canvas.width, canvas.height)
  }
  function readScroll() {
    const box = section.getBoundingClientRect()
    target = clamp(-box.top / (box.height - height))
  }

  function draw(p: number, time: number) {
    const alive = 1 - range(p, 0.3, 0.42)
    const mouth = mouthAt(p) + Math.sin(time * 1.9) * 0.035 * alive

    // a câmera começa dentro da boca e termina no corpo inteiro
    const near = Math.min((width * 0.98) / 500, (height * 0.86) / 455)
    const far = Math.min((width * 1.02) / 1500, (height * 0.7) / ART.height)
    const zoom =
      near *
      Math.pow(far / near, ease(range(p, 0.52, 0.86))) *
      (1 + 0.05 * ease(range(p, 0.3, 0.42)) * (1 - range(p, 0.44, 0.5)))
    const away = clamp((1 / zoom - 1 / near) / (1 / far - 1 / near || 1))
    const bite = range(p, 0.47, 0.5) * (1 - range(p, 0.5, 0.56))
    const cx = mix(800, 840, away) + Math.sin(p * 900) * 9 * bite
    const cy =
      mix(818, ART.height - (height * 0.5 - 14) / far, away) -
      Math.cos(p * 700) * 12 * bite
    const chew = p > 0.5 && p < 0.8 ? (1 - mouth) * 0.09 : 0
    const gulp = Math.sin(Math.PI * range(p, 0.8, 0.9))
    look.x += (mouse.x - look.x) * 0.08
    look.y += (mouse.y - look.y) * 0.08

    set('tam', width, height)
    set('centro', cx, cy)
    set('ancora', 800, 1500)
    set(
      'sq',
      1 + bite * 0.025 - chew * 0.6 + gulp * 0.04,
      1 - bite * 0.035 + chew - gulp * 0.05,
    )
    set('esc', zoom)
    set('c', mouth)
    set('lod', Math.max(0, Math.log2(1 / (zoom * ratio)) - 0.35))
    set('olhar', -look.x * 9, -look.y * 6)

    // o texto treme de leve e depois é puxado para o fundo da boca
    const pull = ease(range(p, 0.3, 0.47))
    const shake = range(p, 0.3, 0.36) * (1 - range(p, 0.44, 0.47))
    set('tx', 801 + Math.sin(time * 1.3) * 2.5 * alive)
    set('ty', mix(874, 868, pull) + Math.sin(time * 2.1) * 3 * alive)
    set('ts', mix(1, 0.8, pull) * (1 + Math.sin(time * 2.6) * 0.012 * alive))
    set(
      'tr',
      Math.sin(time * 1.7) * 0.02 * alive + Math.sin(p * 160) * 0.05 * shake,
    )
    set('alfa', p < 0.52 ? 1 : 0)
    const chewing = ease(range(p, 0.45, 0.5)) * (1 - ease(range(p, 0.76, 0.84)))
    const blink = time % 4.6 < 0.16 && p < 0.44 ? 1 : 0
    set('pisca', Math.max(chewing, gulp * 0.9, blink))
    gl!.drawArrays(gl!.TRIANGLES, 0, 3)

    // o fundo clareia: de #120733 para #f3eeff
    const light = ease(range(p, 0.52, 0.8))
    const shade = (from: number, to: number) => Math.round(mix(from, to, light))
    stage.style.backgroundColor = `rgb(${shade(18, 243)},${shade(7, 238)},${shade(51, 255)})`

    const mouthX = width / 2 + (800 - cx) * zoom
    const mouthY = height / 2 + (860 - cy) * zoom
    const small = width < 700
    papers.forEach((paper, i) => {
      const { x, y, depth, tilt, at } = PAPERS[i]
      const flown = range(p, at, at + 0.2)
      const suck = flown ** 3
      const w = paper.offsetWidth
      const size = (small ? 0.62 : 1) * depth
      const edge = (w * size) / 2 + 2
      const restX = clamp(x * width, edge, width - edge)
      const restY =
        (small ? (y < 0.5 ? y * 0.62 + 0.05 : y + 0.09) : y) * height
      const left = mix(restX + look.x * 34 * depth, mouthX, suck)
      const top = mix(
        restY -
          p * height * 0.35 * (depth - 0.6) +
          look.y * 24 * depth +
          Math.sin(time * 1.4 + x * 9) * 7,
        mouthY,
        suck,
      )
      const turn = tilt + suck * (tilt > 0 ? 300 : -300)
      paper.style.transform = `translate(${left - w / 2}px,${top - paper.offsetHeight / 2}px) rotate(${turn}deg) scale(${size * mix(1, 0.12, suck)})`
      paper.style.opacity = flown >= 1 ? '0' : '1'
    })

    const pop = range(p, 0.475, 0.52)
    const gone = range(p, 0.58, 0.63)
    const grow =
      pop < 0.7 ? mix(0.2, 1.18, pop / 0.7) : mix(1.18, 1, (pop - 0.7) / 0.3)
    const chompY = Math.min(mouthY + height * 0.3, height * 0.8) - gone * 60
    chomp.style.opacity = pop > 0 ? `${1 - gone}` : '0'
    chomp.style.transform = `translate(${(width - chomp.offsetWidth) / 2}px,${chompY - chomp.offsetHeight / 2}px) rotate(-7deg) scale(${grow})`

    // as letras espirram da boca; cada uma tem sempre o mesmo caminho
    crumbs.forEach((crumb, i) => {
      const a = Math.sin(i * 91.7) * 0.5 + 0.5
      const b = Math.sin(i * 47.3) * 0.5 + 0.5
      const fly = range(p, 0.485 + b * 0.05, 0.72 + b * 0.05)
      const reach = Math.min(width, 900) * 0.62 * (i % 2 ? 1 : -1)
      const left = mouthX + reach * (0.25 + a * 0.75) * fly - 20
      const top =
        mouthY - 30 - (0.5 + b * 0.6) * height * fly + height * 1.25 * fly * fly
      crumb.style.opacity =
        fly > 0 && fly < 1 ? `${1 - range(fly, 0.75, 1)}` : '0'
      crumb.style.transform = `translate(${left}px,${top}px) rotate(${(a - 0.5) * 900 * fly}deg) scale(${mix(0.7, 1, fly)})`
    })

    const end = ease(range(p, 0.84, 0.93))
    ending.style.opacity = `${end}`
    ending.style.transform = `translateY(${(1 - end) * 30}px)`
    hint.style.opacity = `${1 - range(p, 0.02, 0.07)}`
  }

  let frame = 0
  let last = 0
  function tick(ms: number) {
    const time = ms / 1000
    const step = Math.min(0.05, time - last)
    last = time
    const before = current
    current += (target - current) * (1 - Math.exp(-step * 10))
    if (Math.abs(target - current) < 0.0002) current = target
    // quem salta a página inteira não ouve tudo de uma vez
    if (current - before < 0.05)
      for (const [at, sound] of SOUNDS)
        if (before < at && current >= at) playSound(sound)
    draw(current, time)
    frame = requestAnimationFrame(tick)
  }

  screen.append(canvas)
  measure()
  readScroll()
  current = target
  draw(current, 0)

  // para de desenhar fora da tela
  const watcher = new IntersectionObserver((entries) => {
    cancelAnimationFrame(frame)
    if (entries[entries.length - 1].isIntersecting) {
      frame = requestAnimationFrame(tick)
    }
  })
  watcher.observe(stage)
  const resizer = new ResizeObserver(() => {
    measure()
    readScroll()
  })
  resizer.observe(stage)
  const stop = () => {
    cancelAnimationFrame(frame)
    watcher.disconnect()
    resizer.disconnect()
    canvas.remove()
    gl.getExtension('WEBGL_lose_context')?.loseContext()
  }
  signal.addEventListener('abort', stop, { once: true })
  addEventListener('scroll', readScroll, { passive: true, signal })
  addEventListener(
    'pointermove',
    (event) => {
      if (event.pointerType !== 'mouse') return
      mouse.x = (event.clientX / width) * 2 - 1
      mouse.y = (event.clientY / height) * 2 - 1
    },
    { signal },
  )
  // o navegador pode tomar a placa de vídeo de volta
  canvas.addEventListener('webglcontextlost', onLost, { signal })
}
