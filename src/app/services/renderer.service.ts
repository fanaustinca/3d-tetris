import { Injectable } from '@angular/core';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GameState, GRID_D, GRID_H, GRID_W } from '../models/game.models';

@Injectable({ providedIn: 'root' })
export class RendererService {
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private renderer!: THREE.WebGLRenderer;
  private controls!: OrbitControls;
  private animFrameId: number | null = null;
  private blockGeo!: THREE.BoxGeometry;
  private matCache = new Map<number, THREE.MeshPhongMaterial>();
  private activeMeshes: THREE.Object3D[] = [];
  private initialized = false;

  init(container: HTMLElement): void {
    if (this.initialized) {
      this.dispose();
    }

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0a0a1a);

    const w = container.clientWidth || 800;
    const h = container.clientHeight || 600;
    this.camera = new THREE.PerspectiveCamera(60, w / h, 0.1, 200);
    this.camera.position.set(12, 22, 12);
    this.camera.lookAt(2.5, 8, 2.5);

    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    container.appendChild(this.renderer.domElement);

    // Lights
    const ambient = new THREE.AmbientLight(0xffffff, 0.5);
    this.scene.add(ambient);
    const dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
    dirLight.position.set(5, 10, 5);
    dirLight.castShadow = true;
    this.scene.add(dirLight);

    // OrbitControls
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(2.5, 8, 2.5);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.05;
    this.controls.update();

    // Shared block geometry
    this.blockGeo = new THREE.BoxGeometry(0.9, 0.9, 0.9);

    // Draw grid
    this.drawGrid();

    // Start animation loop
    this.initialized = true;
    this.animate();
  }

  private drawGrid(): void {
    // Outer wireframe box
    const boxGeo = new THREE.BoxGeometry(GRID_W, GRID_H, GRID_D);
    const edges = new THREE.EdgesGeometry(boxGeo);
    const lineMat = new THREE.LineBasicMaterial({
      color: 0x334466,
      transparent: true,
      opacity: 0.6
    });
    const wireframe = new THREE.LineSegments(edges, lineMat);
    wireframe.position.set(GRID_W / 2, GRID_H / 2, GRID_D / 2);
    this.scene.add(wireframe);
    boxGeo.dispose();

    // Floor grid lines
    const floorMat = new THREE.LineBasicMaterial({
      color: 0x223355,
      transparent: true,
      opacity: 0.5
    });
    const floorPoints: THREE.Vector3[] = [];
    for (let x = 0; x <= GRID_W; x++) {
      floorPoints.push(new THREE.Vector3(x, 0, 0));
      floorPoints.push(new THREE.Vector3(x, 0, GRID_D));
    }
    for (let z = 0; z <= GRID_D; z++) {
      floorPoints.push(new THREE.Vector3(0, 0, z));
      floorPoints.push(new THREE.Vector3(GRID_W, 0, z));
    }
    const floorGeo = new THREE.BufferGeometry().setFromPoints(floorPoints);
    const floorGrid = new THREE.LineSegments(floorGeo, floorMat);
    this.scene.add(floorGrid);

    // Vertical grid lines along edges (every 5 units height)
    const vertMat = new THREE.LineBasicMaterial({
      color: 0x223355,
      transparent: true,
      opacity: 0.3
    });
    for (let h = 5; h < GRID_H; h += 5) {
      const hPoints: THREE.Vector3[] = [];
      for (let x = 0; x <= GRID_W; x++) {
        hPoints.push(new THREE.Vector3(x, h, 0));
        hPoints.push(new THREE.Vector3(x, h, GRID_D));
      }
      for (let z = 0; z <= GRID_D; z++) {
        hPoints.push(new THREE.Vector3(0, h, z));
        hPoints.push(new THREE.Vector3(GRID_W, h, z));
      }
      const hGeo = new THREE.BufferGeometry().setFromPoints(hPoints);
      const hGrid = new THREE.LineSegments(hGeo, vertMat);
      this.scene.add(hGrid);
    }
  }

  updateState(state: GameState): void {
    if (!this.initialized) return;

    // Remove previous active meshes
    for (const mesh of this.activeMeshes) {
      this.scene.remove(mesh);
      if (mesh instanceof THREE.Mesh) {
        // don't dispose shared geometry
        if ((mesh.material as THREE.Material).dispose) {
          (mesh.material as THREE.Material).dispose();
        }
      }
    }
    this.activeMeshes = [];

    // Placed blocks from grid
    const grid = state.grid;
    for (let z = 0; z < GRID_H; z++) {
      for (let y = 0; y < GRID_D; y++) {
        for (let x = 0; x < GRID_W; x++) {
          const cell = grid[z][y][x];
          if (cell !== null) {
            const mat = this.getOrCreateMat(cell);
            const mesh = new THREE.Mesh(this.blockGeo, mat);
            // game (x,y,z) -> three.js (x+0.5, z+0.5, y+0.5)
            mesh.position.set(x + 0.5, z + 0.5, y + 0.5);
            this.scene.add(mesh);
            this.activeMeshes.push(mesh);
          }
        }
      }
    }

    // Ghost blocks
    for (const b of state.ghostBlocks) {
      const ghostMat = new THREE.MeshPhongMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.15
      });
      const mesh = new THREE.Mesh(this.blockGeo, ghostMat);
      mesh.position.set(b.x + 0.5, b.z + 0.5, b.y + 0.5);
      this.scene.add(mesh);
      this.activeMeshes.push(mesh);

      // Edge outline for ghost
      const edgesGeo = new THREE.EdgesGeometry(this.blockGeo);
      const edgeMat = new THREE.LineBasicMaterial({
        color: 0x88ccff,
        transparent: true,
        opacity: 0.4
      });
      const edges = new THREE.LineSegments(edgesGeo, edgeMat);
      edges.position.set(b.x + 0.5, b.z + 0.5, b.y + 0.5);
      this.scene.add(edges);
      this.activeMeshes.push(edges);
    }

    // Active piece
    if (state.activePiece) {
      const def = state.activePiece.def;
      const activeMat = new THREE.MeshPhongMaterial({
        color: def.color,
        emissive: def.color,
        emissiveIntensity: 0.3,
        shininess: 60
      });
      for (const b of state.activePiece.blocks) {
        const mesh = new THREE.Mesh(this.blockGeo, activeMat);
        mesh.position.set(b.x + 0.5, b.z + 0.5, b.y + 0.5);
        this.scene.add(mesh);
        this.activeMeshes.push(mesh);
      }
    }
  }

  resize(): void {
    if (!this.initialized || !this.renderer) return;
    const canvas = this.renderer.domElement;
    const container = canvas.parentElement;
    if (!container) return;
    const w = container.clientWidth;
    const h = container.clientHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  dispose(): void {
    if (this.animFrameId !== null) {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
    }
    if (this.renderer) {
      const canvas = this.renderer.domElement;
      canvas.parentElement?.removeChild(canvas);
      this.renderer.dispose();
    }
    if (this.controls) {
      this.controls.dispose();
    }
    this.matCache.forEach(mat => mat.dispose());
    this.matCache.clear();
    if (this.blockGeo) this.blockGeo.dispose();
    this.activeMeshes = [];
    this.initialized = false;
  }

  private getOrCreateMat(color: number): THREE.MeshPhongMaterial {
    if (!this.matCache.has(color)) {
      this.matCache.set(color, new THREE.MeshPhongMaterial({ color, shininess: 30 }));
    }
    return this.matCache.get(color)!;
  }

  private animate = (): void => {
    this.animFrameId = requestAnimationFrame(this.animate);
    this.controls?.update();
    this.renderer?.render(this.scene, this.camera);
  };
}
