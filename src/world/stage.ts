import type { Traveller } from "./movement";
import * as T from "three";
import { Art, disposeScene } from "./surfaces";
import { classroom } from "./room";
export type View = "intro" | "menu" | "desk" | "top" | "inspect";
export type Visual = {
  room: number;
  time: number;
  quality: number;
  reduce: boolean;
};
export class Stage {
  renderer: T.WebGLRenderer;
  camera = new T.PerspectiveCamera(40, 1, 0.05, 125);
  live = new T.Scene();
  room: ReturnType<typeof classroom>;
  buffer = new T.WebGLRenderTarget(1, 1, {
    depthTexture: new T.DepthTexture(1, 1),
    samples: 0,
  });
  screen = new T.Scene();
  composite = new T.WebGLRenderTarget(1, 1, { depthBuffer: false });
  background = new T.Scene();
  flatCamera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  settings: Visual;
  view: View = "intro";
  target = new T.Vector3();
  shift = new T.Vector2();
  dirty = true;
  scale = 1;
  moving = true;
  last = 0;
  constructor(
    public canvas: HTMLCanvasElement,
    public art: Art,
    settings: Visual,
  ) {
    this.settings = settings;
    this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
    });
    this.renderer.autoClear = false;
    this.renderer.toneMapping = T.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.type = T.PCFSoftShadowMap;
    this.buffer.texture.colorSpace = T.SRGBColorSpace;
    this.composite.texture.colorSpace = T.SRGBColorSpace;
    // Restore both attachments when reusing a still camera. Without depth,
    // live pens would be visible through the desk or foreground furniture.
    this.background.add(
      new T.Mesh(
        new T.PlaneGeometry(2, 2),
        new T.ShaderMaterial({
          uniforms: {
            t: { value: this.composite.texture },
            depth: { value: this.buffer.depthTexture },
          },
          vertexShader:
            "varying vec2 vUv; void main(){vUv=uv; gl_Position=vec4(position.xy,0.,1.);}",
          fragmentShader: `uniform sampler2D t,depth; varying vec2 vUv;
      void main(){
        gl_FragDepth=texture2D(depth,vUv).r;
        gl_FragColor=texture2D(t,vUv);
        #include <colorspace_fragment>
      }`,
          depthFunc: T.AlwaysDepth,
        }),
      ),
    );
    this.live.environment = art.env;
    this.live.environmentIntensity = 1.03;
    const bg = new T.ShaderMaterial({
      uniforms: {
        t: { value: this.buffer.texture },
        depth: { value: this.buffer.depthTexture },
        strength: { value: 1 },
      },
      vertexShader:
        "varying vec2 vUv; void main(){vUv=uv; gl_Position=vec4(position.xy,0.,1.);}",
      fragmentShader: `uniform sampler2D t,depth; uniform float strength; varying vec2 vUv;
 void main(){
 float z=.05/(1.-texture2D(depth,vUv).r*.9996);
 float radius=strength*smoothstep(10.,20.,z);
 vec3 rgb=texture2D(t,vUv).rgb;
 if(radius>.01){for(int i=1;i<=12;i++){float a=float(i)*2.4;rgb+=texture2D(t,vUv+vec2(cos(a),sin(a))*sqrt(float(i))*radius*.00095).rgb;}rgb/=13.;}
 vec2 fromCenter=vUv-.5;
 rgb*=1.07-.65*dot(fromCenter,fromCenter);
 rgb = pow(max(rgb,vec3(0.)),vec3(1.055));
 gl_FragColor=vec4(rgb,1.);
 #include <colorspace_fragment>
 }`,
      depthWrite: false,
      depthTest: false,
    });
    this.screen.add(new T.Mesh(new T.PlaneGeometry(2, 2), bg));
    this.room = classroom(art, settings.room, settings.time, settings.quality);
    this.illuminate();
    this.resize();
    this.camera.position.copy(this.target);
    this.update(0, true);
  }
  illuminate() {
    this.live.children
      .filter((o) => o instanceof T.Light)
      .forEach((o) => this.live.remove(o));
    this.live.environment = this.art.env;
    this.live.environmentIntensity = 0.65;
    this.live.add(
      Object.assign(this.room.sun.clone(), { castShadow: false }),
      this.room.scene.children
        .find((o) => o instanceof T.HemisphereLight)!
        .clone(),
    );
    const rim = new T.DirectionalLight(0xd6f2ff, 1.34);
    rim.position.set(2, 2, -4);
    this.live.add(rim);
    this.renderer.shadowMap.needsUpdate = true;
  }
  configure(s: Visual) {
    if (
      this.settings.room !== s.room ||
      this.settings.time !== s.time ||
      this.settings.quality !== s.quality
    ) {
      this.room.sun.shadow.dispose();
      disposeScene(this.room.scene);
      this.room = classroom(this.art, s.room, s.time, s.quality);
      this.illuminate();
    }
    this.settings = s;
    this.resize();
  }
  resize() {
    const w = innerWidth,
      h = innerHeight;
    this.camera.aspect = w / h;
    this.renderer.setPixelRatio(
      Math.min(devicePixelRatio, [0.85, 1, 1.45, 2][this.settings.quality]) *
        this.scale,
    );
    this.renderer.setSize(w, h, false);
    this.buffer.setSize(this.canvas.width, this.canvas.height);
    this.composite.setSize(this.canvas.width, this.canvas.height);
    if (!this.free && !this.custom) this.frame(this.view);
    else {
      this.camera.updateProjectionMatrix();
      if (this.custom && !this.free) {
        this.camera.projectionMatrix.elements[8] = this.offset.x;
        this.camera.projectionMatrix.elements[9] = this.offset.y;
        this.camera.projectionMatrixInverse
          .copy(this.camera.projectionMatrix)
          .invert();
      }
    }
    this.dirty = true;
  }
  center = new T.Vector3();
  focusPoint = new T.Vector3();
  focusPen(p: { x: number; y: number; z: number }) {
    this.focusPoint.copy(p);
    this.target.setLength(4.6);
    this.orbit(0, 0, 1);
  }
  free = false;
  custom = false;
  present(t: Traveller) {
    const c = this.camera;
    this.free = true;
    this.moving = false;
    this.dirty = true;
    c.position.copy(t.position);
    c.rotation.set(t.tilt, t.yaw, 0, "YXZ");
    c.fov = c.aspect < 0.86 ? 86 : 65;
    c.zoom = t.lens;
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
  }
  // Move around the desk at the current height, then adjust height independently.
  // The same clearance envelope as orbit keeps the camera above the furniture.
  moveMatch(side: number, forward: number, rise: number, distance: number) {
    const dest = new T.Spherical().setFromVector3(this.target);
    const horizontal = dest.radius * Math.sin(dest.phi);
    const height = this.target.y;
    const nextHorizontal = T.MathUtils.clamp(
      horizontal - forward * distance,
      0.025,
      13.2,
    );
    const nextHeight = T.MathUtils.clamp(height + rise * distance, 0.82, 13.5);
    dest.theta += (side * distance) / Math.max(horizontal, 2);
    dest.radius = T.MathUtils.clamp(
      Math.hypot(nextHorizontal, nextHeight),
      2.35,
      14,
    );
    dest.phi = T.MathUtils.clamp(
      Math.atan2(nextHorizontal, nextHeight),
      0.002,
      Math.PI / 2 - 0.34,
    );
    const next = new T.Vector3().setFromSpherical(dest);
    if (next.distanceTo(this.target) < 1e-6) return false;
    this.target.copy(next);
    this.custom = true;
    this.moving = true;
    return true;
  }
  // Lock the actually displayed camera for an aiming gesture, rather than
  // projecting the pointer through a camera which is still settling.
  holdMatchView() {
    if (!this.custom || !this.moving) return;
    this.target.copy(this.camera.position);
    this.focusPoint.copy(this.center);
    this.shift.copy(this.offset);
    this.moving = false;
    this.dirty = true;
  }
  orbit(dx: number, dy: number, zoom: number) {
    const dest = new T.Spherical().setFromVector3(this.target);
    dest.theta -= dx * 0.007;
    dest.phi = T.MathUtils.clamp(
      dest.phi - dy * 0.006,
      0.002,
      Math.PI / 2 - 0.34,
    );
    dest.radius = T.MathUtils.clamp(dest.radius / zoom, 2.35, 14);
    this.target.setFromSpherical(dest);
    this.custom = true;
    this.moving = true;
  }
  // Seated eye 48 cm above the playing surface. Sight down the selected
  // line of play from the student's side, with extra room on narrow phones.
  seated(from: T.Vector3, to: T.Vector3) {
    const side = from.clone().sub(to);
    side.y = 0;
    if (side.lengthSq() < 0.001) side.z = 1;
    side.normalize();
    this.custom = true;
    // Place the eye behind the active pen, even after a pen moves off-centre.
    this.target.copy(from).addScaledVector(side, 4.15).setY(4.8);
    this.focusPoint.copy(from).lerp(to, 0.46).setY(0);
    this.shift.set(0, 0);
    this.moving = true;
  }
  frame(view: View) {
    const cut = this.free;
    this.focusPoint.setScalar(0);
    if (cut) this.center.setScalar(0);
    this.free = this.custom = false;
    this.camera.zoom = 1;
    this.view = view;
    this.last = performance.now();
    const a = this.camera.aspect,
      phone = a < 0.86;
    const menu = view === "menu",
      intro = view === "intro",
      top = view === "top",
      inspect = view === "inspect";
    const dir = new T.Vector3(
      intro ? -4 : phone ? 0.001 : -1.65,
      top ? 9 : phone ? 6.8 : intro ? 1.55 : menu ? 1.66 : 2.8,
      top ? 0.001 : 7.4,
    ).normalize();
    if (top) dir.set(0, 1, 0.0001);
    if (phone && !intro)
      dir.set(0, top ? 1 : 0.85, top ? 0.001 : 0.52).normalize();
    const sideways = phone && !menu && !intro && !inspect;
    if (sideways) dir.set(top ? -0.0001 : -0.32, 1, 0).normalize();
    const c = this.camera;
    c.fov =
      (2 * Math.atan((sideways ? 0.43 : 0.68) / Math.min(1.84, a)) * 180) /
      Math.PI;
    this.shift.set(
      menu && !phone ? -0.31 : 0,
      menu && phone
        ? innerHeight < 710
          ? -0.36
          : -0.22
        : inspect
          ? innerHeight < 550
            ? -0.32
            : -0.21
          : menu
            ? 0
            : 0.018,
    );
    let length = inspect ? 2.66 : intro ? 10 : menu ? 6.65 : sideways ? 5 : 6;
    // Fit all four corners with space for the score and shot control.
    if (!intro && !inspect && !menu) {
      const test = c.clone();
      for (; length < 28; length += 0.1) {
        test.position.copy(dir).multiplyScalar(length);
        test.lookAt(0, 0, 0);
        test.updateProjectionMatrix();
        test.updateMatrixWorld();
        const corners = [-1, 1].flatMap((x) =>
          [-1, 1].map((z) => new T.Vector3(3.2 * x, 0, 2.1 * z).project(test)),
        );
        if (
          corners.every(
            (p) =>
              Math.abs(p.x) < 0.956 &&
              p.y < 0.8 &&
              p.y > -(innerHeight < 500 ? 0.55 : 0.665),
          )
        )
          break;
      }
    }
    this.target.copy(dir).multiplyScalar(length);
    if (cut) {
      this.camera.position.copy(this.target);
      this.offset.copy(this.shift);
    }
    this.moving = true;
    this.dirty = true;
  }
  offset = new T.Vector2();
  update(ms: number, snap = false) {
    if (this.free) return;
    const c = this.camera;
    const blend =
      snap || this.settings.reduce || (ms - this.last > 190 && this.last > 0)
        ? 1
        : 1 - Math.exp(-Math.max(0, Math.min(120, ms - this.last)) / 145);
    this.last = ms;
    if (this.moving) {
      // Follow the arc even when switching sides so a transition never
      // crosses through the playing surface.
      const from = new T.Spherical().setFromVector3(c.position);
      const to = new T.Spherical().setFromVector3(this.target);
      const angle = to.theta - from.theta;
      from.theta += blend * Math.atan2(Math.sin(angle), Math.cos(angle));
      from.phi += (to.phi - from.phi) * blend;
      from.radius += (to.radius - from.radius) * blend;
      c.position.setFromSpherical(from);
      this.offset.lerp(this.shift, blend);
      this.center.lerp(this.focusPoint, blend);
      if (
        c.position.distanceTo(this.target) < 0.012 &&
        this.offset.distanceTo(this.shift) < 0.002 &&
        this.center.distanceTo(this.focusPoint) < 0.002
      ) {
        this.moving = false;
        c.position.copy(this.target);
        this.offset.copy(this.shift);
        this.center.copy(this.focusPoint);
      }
      c.lookAt(this.center);
      c.updateProjectionMatrix();
      c.projectionMatrix.elements[8] = this.offset.x;
      c.projectionMatrix.elements[9] = this.offset.y;
      c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
      c.updateMatrixWorld();
      this.dirty = true;
    }
  }
  // Render the cutaway without overwriting the player's lens, pose or cache.
  cinematic = new T.PerspectiveCamera(44, 1, 0.05, 125);
  render(edge?: { x: number; z: number }, progress = 0) {
    const r = this.renderer;
    if (edge) {
      const c = this.cinematic;
      c.aspect = this.camera.aspect;
      c.fov = c.aspect < 0.9 ? 67 : 44;
      const theta = Math.atan2(edge.x, edge.z) + 0.56 - 0.35 * progress;
      const range = (c.aspect < 0.9 ? 4.1 : 3.4) - progress * 0.48;
      c.position.set(
        edge.x + range * Math.sin(theta),
        2.48 - progress * 0.42,
        edge.z + range * Math.cos(theta),
      );
      c.lookAt(edge.x * 0.86, 0, edge.z * 0.86);
      c.updateProjectionMatrix();
      r.setRenderTarget(null);
      r.clear();
      r.render(this.room.scene, c);
      r.render(this.live, c);
      return;
    }
    if (this.free || (this.custom && this.moving)) {
      // Keep depth live while moving. Rebuild the static cache on settling.
      this.dirty = true;
      // Exploration uses a shared depth buffer with no cached projections.
      r.setRenderTarget(null);
      r.clear();
      r.render(this.room.scene, this.camera);
      r.render(this.live, this.camera);
      return;
    }
    if (this.dirty) {
      r.setRenderTarget(this.buffer);
      r.clear();
      r.render(this.room.scene, this.camera);
      r.setRenderTarget(null);
      const m = (
        this.screen.children[0] as T.Mesh<T.PlaneGeometry, T.ShaderMaterial>
      ).material;
      m.uniforms.strength.value =
        this.settings.quality === 0
          ? 0
          : this.view === "inspect"
            ? 2
            : this.view === "menu"
              ? 1.25
              : 0.52;
      r.setRenderTarget(this.composite);
      r.clear();
      r.render(this.screen, this.flatCamera);
      r.setRenderTarget(null);
      this.dirty = false;
    }
    r.clear();
    r.render(this.background, this.flatCamera);
    // The collection viewer presents an enlarged, freely rotating model.
    if (this.view === "inspect") r.clearDepth();
    r.render(this.live, this.camera);
  }
  ray(x: number, y: number, height = 0) {
    const rc = new T.Raycaster();
    rc.setFromCamera(
      new T.Vector2((2 * x) / innerWidth - 1, 1 - (2 * y) / innerHeight),
      this.camera,
    );
    return rc.ray.intersectPlane(
      new T.Plane(new T.Vector3(0, 1, 0), -height),
      new T.Vector3(),
    );
  }
  dispose() {
    this.room.sun.shadow.dispose();
    for (const s of [this.room.scene, this.screen, this.background, this.live])
      disposeScene(s);
    Object.values(this.art).forEach((t) => t.dispose());
    this.buffer.dispose();
    this.composite.dispose();
    this.renderer.dispose();
  }
}
