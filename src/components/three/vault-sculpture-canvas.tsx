'use client';

import { useEffect, useRef } from 'react';
import * as THREE from 'three';

function createRoundedSlabGeometry(
  width: number,
  height: number,
  depth: number,
  radius: number,
  bevelSegments: number,
  curveSegments: number,
): THREE.ExtrudeGeometry {
  const x = -width / 2;
  const y = -height / 2;
  const shape = new THREE.Shape();

  shape.moveTo(x + radius, y);
  shape.lineTo(x + width - radius, y);
  shape.quadraticCurveTo(x + width, y, x + width, y + radius);
  shape.lineTo(x + width, y + height - radius);
  shape.quadraticCurveTo(
    x + width,
    y + height,
    x + width - radius,
    y + height,
  );
  shape.lineTo(x + radius, y + height);
  shape.quadraticCurveTo(x, y + height, x, y + height - radius);
  shape.lineTo(x, y + radius);
  shape.quadraticCurveTo(x, y, x + radius, y);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.035,
    bevelSize: 0.035,
    bevelSegments,
    curveSegments,
  });
  geo.center();
  return geo;
}

// Sculptural 3D archival vault plates: layered porcelain, sand, charcoal, forest-green seal,
// and brushed bronze clasp with real soft studio shadows. No wireframe grid or neon orbs.
export function VaultSculptureCanvas({
  onFallback,
}: {
  onFallback: () => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const prefersReduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    const isMobile = window.innerWidth < 768;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      onFallback();
      return;
    }

    const width = Math.max(container.clientWidth, 240);
    const height = Math.max(container.clientHeight, 260);
    renderer.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 1.75),
    );
    renderer.setSize(width, height, false);
    renderer.setClearColor(0x000000, 0);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    renderer.domElement.className = 'block size-full';
    renderer.domElement.setAttribute('aria-hidden', 'true');
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 50);
    camera.position.set(0.35, 0.35, 6.2);
    camera.lookAt(0, -0.05, 0);

    // Warm studio daylight lighting
    const hemi = new THREE.HemisphereLight(0xffffff, 0xede7dc, 1.35);
    const keyLight = new THREE.DirectionalLight(0xfffaf0, 2.15);
    keyLight.position.set(3.4, 4.8, 4.4);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(isMobile ? 512 : 1024, isMobile ? 512 : 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 16;
    keyLight.shadow.camera.left = -3.2;
    keyLight.shadow.camera.right = 3.2;
    keyLight.shadow.camera.top = 3.2;
    keyLight.shadow.camera.bottom = -3.2;
    keyLight.shadow.bias = -0.0005;

    const fillLight = new THREE.DirectionalLight(0xd9e4dc, 0.85);
    fillLight.position.set(-3.5, 1.2, 2.5);
    scene.add(hemi, keyLight, fillLight);

    // Subtle ground shadow plane so floating plates feel grounded over Soft Ivory canvas
    const floorGeo = new THREE.PlaneGeometry(8, 8);
    const floorMat = new THREE.ShadowMaterial({ opacity: 0.09 });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -1.62;
    floor.receiveShadow = true;
    scene.add(floor);

    const assembly = new THREE.Group();
    assembly.rotation.set(0.12, -0.26, -0.04);
    scene.add(assembly);

    const bevelSegs = isMobile ? 2 : 4;
    const curveSegs = isMobile ? 8 : 16;

    // Disposables registry
    const geometries: THREE.BufferGeometry[] = [floorGeo];
    const materials: THREE.Material[] = [floorMat];

    // 1. Rear Soft Sand Archival Slab
    const backSlabGeo = createRoundedSlabGeometry(
      1.95,
      2.45,
      0.1,
      0.14,
      bevelSegs,
      curveSegs,
    );
    const backSlabMat = new THREE.MeshPhysicalMaterial({
      color: 0xede7dc,
      roughness: 0.56,
      metalness: 0.04,
      clearcoat: 0.14,
    });
    const backSlab = new THREE.Mesh(backSlabGeo, backSlabMat);
    backSlab.position.set(-0.32, 0.08, -0.58);
    backSlab.rotation.z = 0.06;
    backSlab.castShadow = true;
    backSlab.receiveShadow = true;
    assembly.add(backSlab);
    geometries.push(backSlabGeo);
    materials.push(backSlabMat);

    // 2. Middle Pure Porcelain Document Plate with recessed sage header rule
    const midSlabGeo = createRoundedSlabGeometry(
      1.88,
      2.36,
      0.11,
      0.14,
      bevelSegs,
      curveSegs,
    );
    const midSlabMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.36,
      metalness: 0.03,
      clearcoat: 0.32,
      clearcoatRoughness: 0.25,
    });
    const midSlab = new THREE.Mesh(midSlabGeo, midSlabMat);
    midSlab.position.set(0.02, -0.02, -0.04);
    midSlab.castShadow = true;
    midSlab.receiveShadow = true;
    assembly.add(midSlab);
    geometries.push(midSlabGeo);
    materials.push(midSlabMat);

    // Dimensional archival text lines on middle slab (subtle sage & stone bars)
    const barMat = new THREE.MeshStandardMaterial({
      color: 0xdad7cf,
      roughness: 0.6,
    });
    const accentBarMat = new THREE.MeshStandardMaterial({
      color: 0xa8b8a5,
      roughness: 0.5,
    });
    materials.push(barMat, accentBarMat);

    const barSpecs = [
      { w: 0.85, y: 0.72, mat: accentBarMat },
      { w: 1.24, y: 0.42, mat: barMat },
      { w: 1.05, y: 0.22, mat: barMat },
      { w: 1.18, y: 0.02, mat: barMat },
    ];
    for (const spec of barSpecs) {
      const bGeo = new THREE.BoxGeometry(spec.w, 0.06, 0.02);
      const bar = new THREE.Mesh(bGeo, spec.mat);
      bar.position.set(-0.62 + spec.w / 2, spec.y, 0.09);
      midSlab.add(bar);
      geometries.push(bGeo);
    }

    // 3. Front Deep Charcoal Vault Shutter Plate (offset lower-right)
    const frontSlabGeo = createRoundedSlabGeometry(
      1.56,
      1.78,
      0.13,
      0.14,
      bevelSegs,
      curveSegs,
    );
    const frontSlabMat = new THREE.MeshPhysicalMaterial({
      color: 0x202421,
      roughness: 0.4,
      metalness: 0.18,
      clearcoat: 0.24,
      clearcoatRoughness: 0.35,
    });
    const frontSlab = new THREE.Mesh(frontSlabGeo, frontSlabMat);
    frontSlab.position.set(0.42, -0.18, 0.48);
    frontSlab.rotation.z = -0.035;
    frontSlab.castShadow = true;
    frontSlab.receiveShadow = true;
    assembly.add(frontSlab);
    geometries.push(frontSlabGeo);
    materials.push(frontSlabMat);

    // 4. Precision Forest-Green Sculpted Seal Medallion mounted cleanly on front slab
    const sealCylGeo = new THREE.CylinderGeometry(
      0.42,
      0.44,
      0.1,
      isMobile ? 28 : 48,
    );
    const sealMat = new THREE.MeshPhysicalMaterial({
      color: 0x315c4c,
      roughness: 0.32,
      metalness: 0.22,
      clearcoat: 0.45,
      clearcoatRoughness: 0.2,
    });
    const sealMedallion = new THREE.Mesh(sealCylGeo, sealMat);
    sealMedallion.rotation.x = Math.PI / 2;
    sealMedallion.position.set(0, 0.04, 0.11);
    sealMedallion.castShadow = true;
    frontSlab.add(sealMedallion);
    geometries.push(sealCylGeo);
    materials.push(sealMat);

    // 5. Brushed Warm Bronze Lock Clasp Pin inlaid inside the Forest-Green medallion
    const claspGeo = new THREE.BoxGeometry(0.11, 0.38, 0.08);
    const bronzeMat = new THREE.MeshStandardMaterial({
      color: 0xc5a267,
      metalness: 0.85,
      roughness: 0.24,
    });
    const clasp = new THREE.Mesh(claspGeo, bronzeMat);
    clasp.position.set(0, 0.04, 0.16);
    clasp.castShadow = true;
    frontSlab.add(clasp);

    const dialGeo = new THREE.CylinderGeometry(
      0.16,
      0.16,
      0.06,
      isMobile ? 20 : 32,
    );
    const dial = new THREE.Mesh(dialGeo, bronzeMat);
    dial.rotation.x = Math.PI / 2;
    dial.position.set(0, 0.15, 0.16);
    frontSlab.add(dial);
    geometries.push(claspGeo, dialGeo);
    materials.push(bronzeMat);

    // Interaction state
    let pointerX = 0;
    let pointerY = 0;
    let isHovered = false;
    let scrollFactor = 0;
    let inViewport = true;
    let frameId = 0;
    let disposed = false;

    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const rect = container.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      pointerX = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      pointerY = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
      isHovered = true;
    };
    const handlePointerLeave = () => {
      pointerX = 0;
      pointerY = 0;
      isHovered = false;
    };
    const handleScroll = () => {
      scrollFactor = Math.min(window.scrollY / 600, 1);
    };

    container.addEventListener('pointermove', handlePointerMove);
    container.addEventListener('pointerleave', handlePointerLeave);
    window.addEventListener('scroll', handleScroll, { passive: true });

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      if (!disposed) onFallback();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry || disposed) return;
      const w = Math.max(entry.contentRect.width, 240);
      const h = Math.max(entry.contentRect.height, 260);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    });
    resizeObserver.observe(container);

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        inViewport = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.05 },
    );
    intersectionObserver.observe(container);

    const clock = new THREE.Clock();

    const renderFrame = () => {
      if (disposed) return;
      if (inViewport && !document.hidden) {
        const t = prefersReduced ? 0 : clock.getElapsedTime();

        // Calm museum-grade floating & subtle pointer-driven depth separation
        const breathe = prefersReduced ? 0 : Math.sin(t * 0.85) * 0.045;
        assembly.position.y = breathe;

        const targetRotX =
          0.12 +
          (prefersReduced ? 0 : -pointerY * 0.1 + scrollFactor * 0.14);
        const targetRotY =
          -0.26 +
          (prefersReduced
            ? 0
            : pointerX * 0.18 + Math.sin(t * 0.45) * 0.045);

        assembly.rotation.x += (targetRotX - assembly.rotation.x) * 0.06;
        assembly.rotation.y += (targetRotY - assembly.rotation.y) * 0.06;

        // Subtle layer inspection separation on hover
        const spread = !prefersReduced && isHovered ? 0.14 : 0;
        backSlab.position.z += (-0.58 - spread - backSlab.position.z) * 0.08;
        frontSlab.position.z += (0.48 + spread - frontSlab.position.z) * 0.08;

        renderer.render(scene, camera);
      }

      if (!prefersReduced) {
        frameId = window.requestAnimationFrame(renderFrame);
      }
    };

    renderFrame();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      container.removeEventListener('pointermove', handlePointerMove);
      container.removeEventListener('pointerleave', handlePointerLeave);
      window.removeEventListener('scroll', handleScroll);
      renderer.domElement.removeEventListener(
        'webglcontextlost',
        handleContextLost,
      );
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      renderer.dispose();
    };
  }, [onFallback]);

  return <div ref={containerRef} className="h-[290px] w-full sm:h-[370px]" />;
}
