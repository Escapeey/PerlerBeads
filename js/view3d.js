/*
 * view3d.js — 3D 自由视角拼豆视图（Three.js 实例化圆柱，对齐 Blender《拼豆.blend》）。
 *
 * 与 Blender 对应：
 *   实例化圆柱(拼豆豆)  → InstancedMesh（单 draw call，支持数十万豆）
 *     实心 solid → CylinderGeometry（闭合圆柱）；空心 hollow → ExtrudeGeometry（圆环截面，真实中空管）
 *   每豆 color 属性     → instanceColor（sRGB→线性，与 Blender 采样一致）
 *   Principled Metallic=1 / Roughness=0.5 → MeshPhysicalMaterial(metalness/roughness)
 *   EEVEE + 世界光 + 点光 → RoomEnvironment IBL + 方向光 + ACES 色调映射
 *   自由视角            → OrbitControls（拖拽旋转 / 滚轮缩放 / 右键平移）
 *   导出模型            → GLTFExporter（EXT_mesh_gpu_instancing + _COLOR_0，可在 Blender 打开）
 *
 * 依赖经 importmap 解析：'three' → js/vendor/three.module.js，'three/addons/' → js/vendor/addons/。
 */
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";

const BG = { dark: 0x3f434a, light: 0xf2efe8, transparent: null };
const DEFAULT_DIR = new THREE.Vector3(0.55, 0.85, 1.0).normalize();
// 空心豆内孔半径 / 外半径（与 render.js HOLE_RATIO 一致；真实拼豆为中空管）
const HOLE_RATIO = 0.5;

export class BeadViewer {
  constructor(container) {
    this.container = container;
    this.result = null;
    this.style = "metal";
    this.background = "transparent";
    this.model = "solid"; // 豆粒模型：solid 实心圆柱 | hollow 空心管（默认实心，保持既有观感）
    this.active = false;
    this._raf = 0;
    this._disposed = false;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.display = "block";
    container.appendChild(renderer.domElement);
    this.renderer = renderer;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(45, 1, 0.01, 2000);
    this.camera.position.copy(DEFAULT_DIR).multiplyScalar(30);

    // 环境光照（IBL）：金属反射所需，等效 Blender 世界光
    const pmrem = new THREE.PMREMGenerator(renderer);
    this._envRT = pmrem.fromScene(new RoomEnvironment(renderer), 0.04);
    this.scene.environment = this._envRT.texture;
    pmrem.dispose();

    const hemi = new THREE.HemisphereLight(0xffffff, 0x404048, 0.7);
    this.scene.add(hemi);
    const key = new THREE.DirectionalLight(0xffffff, 1.1);
    key.position.set(6, 12, 8);
    this.scene.add(key);
    const fill = new THREE.DirectionalLight(0xffffff, 0.35);
    fill.position.set(-8, 4, -6);
    this.scene.add(fill);

    this.material = new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 1.0, roughness: 0.5 });
    this._applyStyle();

    this.beadGroup = new THREE.Group();
    this.scene.add(this.beadGroup);
    this.mesh = null;

    this.controls = new OrbitControls(this.camera, renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.autoRotateSpeed = 1.2;
    this.controls.minDistance = 0.5;
    this.controls.maxDistance = 600;

    this._dummy = new THREE.Object3D();
    this._color = new THREE.Color();
    this._fitDistance = 30;

    this._ro = new ResizeObserver(() => this.resize());
    this._ro.observe(container);
    this.resize();
    this._setBackground();
  }

  // ---------- 构建豆粒 ----------
  setResult(result, opts = {}) {
    this.result = result;
    if (opts.style) this.style = opts.style;
    if (opts.background) this.background = opts.background;
    if (opts.model) this.model = opts.model === "hollow" ? "hollow" : "solid";
    this._applyStyle();
    this._setBackground();
    this._buildMesh();
    this._frame(!this._hasFramed); // 首次取默认视角，之后保留用户轨道角度
    this._hasFramed = true;
    if (this.active) this._renderOnce();
  }

  _buildMesh() {
    if (this.mesh) {
      this.beadGroup.remove(this.mesh);
      this.mesh.geometry.dispose();
      this.mesh = null;
    }
    const { spec, beads } = this.result;
    const { cols, rows, spacingX, spacingY, beadFill } = spec;
    const spacing = Math.min(spacingX, spacingY);
    const radius = (spacing * beadFill) / 2;
    const height = radius * 2; // Blender 圆柱 depth=2×scale0.05 → 高=直径
    const n = beads.length;
    // 自适应分段：豆数越多分段越少，控制顶点总量
    const seg = n <= 20000 ? 32 : n <= 80000 ? 20 : 12;
    const geo = this._makeBeadGeometry(radius, height, seg);
    const mesh = new THREE.InstancedMesh(geo, this.material, n);
    mesh.frustumCulled = false;
    const d = this._dummy, col = this._color;
    const cx = (cols - 1) / 2, cz = (rows - 1) / 2;
    for (let k = 0; k < n; k++) {
      const b = beads[k];
      d.position.set((b.i - cx) * spacingX, 0, (cz - b.j) * spacingY);
      d.rotation.set(0, 0, 0);
      d.scale.set(1, 1, 1);
      d.updateMatrix();
      mesh.setMatrixAt(k, d.matrix);
      col.setRGB(b.r / 255, b.g / 255, b.b / 255, THREE.SRGBColorSpace);
      mesh.setColorAt(k, col);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    this.beadGroup.add(mesh);
    this.mesh = mesh;
    this._beadHeight = height;
    this._extent = Math.max((cols - 1) * spacingX, (rows - 1) * spacingY) + radius * 2;
  }

  // 单颗豆几何：实心=闭合圆柱；空心=圆环截面挤出（外圆+内孔），内壁法线朝内、上下为环面。
  // 两者底面均落在 y=0、高=height，实例矩阵/取景/导出逻辑完全共用。
  _makeBeadGeometry(radius, height, seg) {
    if (this.model === "hollow") {
      const inner = radius * HOLE_RATIO;
      const shape = new THREE.Shape();
      shape.absarc(0, 0, radius, 0, Math.PI * 2, false); // 外圆（逆时针）
      const hole = new THREE.Path();
      hole.absarc(0, 0, inner, 0, Math.PI * 2, true); // 内孔（顺时针 → 正确内壁法线）
      shape.holes.push(hole);
      const geo = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false, curveSegments: seg, steps: 1 });
      geo.rotateX(-Math.PI / 2); // 挤出轴 Z → Y，底面落在 y=0（与实心 translate 对齐）
      return geo;
    }
    const geo = new THREE.CylinderGeometry(radius, radius, height, seg, 1, false);
    geo.translate(0, height / 2, 0); // 底面落在 y=0
    return geo;
  }

  // ---------- 相机取景 ----------
  _frame(resetAngle) {
    const extent = this._extent || 20;
    const fov = (this.camera.fov * Math.PI) / 180;
    const dist = (extent / (2 * Math.tan(fov / 2))) * 1.25;
    this._fitDistance = dist;
    const target = new THREE.Vector3(0, (this._beadHeight || 0.1) / 2, 0);
    this.controls.target.copy(target);
    let dir;
    if (resetAngle || this.camera.position.lengthSq() < 1e-6) {
      dir = DEFAULT_DIR.clone();
    } else {
      dir = this.camera.position.clone().sub(this.controls.target).normalize();
    }
    this.camera.position.copy(target).add(dir.multiplyScalar(dist));
    this.camera.near = Math.max(0.01, dist / 1000);
    this.camera.far = dist * 20 + extent * 4;
    this.camera.updateProjectionMatrix();
    this.controls.update();
  }

  resetView() { this._frame(true); if (this.active) this._renderOnce(); }

  // ---------- 样式 / 背景 ----------
  setStyle(style) { this.style = style; this._applyStyle(); if (this.active) this._renderOnce(); }
  _applyStyle() {
    const m = this.material;
    if (this.style === "metal") {
      m.metalness = 1.0; m.roughness = 0.5; m.clearcoat = 0.0; m.envMapIntensity = 1.0;
    } else {
      // 明亮塑料（v0.1.1）：降 clearcoat/环境镜面（减少白色反光冲淡颜色），靠漫反射呈现鲜艳底色
      m.metalness = 0.0; m.roughness = 0.4; m.clearcoat = 0.2; m.clearcoatRoughness = 0.3; m.envMapIntensity = 0.7;
    }
    m.needsUpdate = true;
  }

  setBackground(key) { this.background = key; this._setBackground(); if (this.active) this._renderOnce(); }
  _setBackground() {
    const hex = BG[this.background];
    if (hex == null) { this.scene.background = null; this.renderer.setClearAlpha(0); }
    else { this.scene.background = new THREE.Color(hex); this.renderer.setClearAlpha(1); }
  }

  setAutoRotate(on) { this.controls.autoRotate = !!on; }

  // ---------- 生命周期 / 渲染 ----------
  setActive(on) {
    if (this._disposed) return;
    this.active = !!on;
    if (this.active) { this.resize(); this._loop(); }
    else { cancelAnimationFrame(this._raf); this._raf = 0; }
  }

  _loop() {
    if (!this.active || this._disposed) return;
    this._raf = requestAnimationFrame(() => this._loop());
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }
  _renderOnce() { this.controls.update(); this.renderer.render(this.scene, this.camera); }

  resize() {
    const w = this.container.clientWidth, h = this.container.clientHeight;
    if (w < 2 || h < 2) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    if (this.active) this._renderOnce();
  }

  // ---------- 导出 ----------
  snapshotPNG() {
    this._renderOnce();
    return this.renderer.domElement.toDataURL("image/png");
  }

  exportGLB() {
    return new Promise((resolve, reject) => {
      if (!this.mesh) { reject(new Error("无豆粒可导出")); return; }
      const exporter = new GLTFExporter();
      exporter.parse(
        this.mesh,
        (buf) => resolve(buf),
        (err) => reject(err instanceof Error ? err : new Error(String(err))),
        { binary: true, onlyVisible: true }
      );
    });
  }

  dispose() {
    this._disposed = true;
    this.active = false;
    cancelAnimationFrame(this._raf);
    this._ro.disconnect();
    this.controls.dispose();
    if (this.mesh) this.mesh.geometry.dispose();
    this.material.dispose();
    this._envRT.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode) this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
  }
}