'use client';

import { useEffect, useRef } from 'react';
import * as THREE from 'three';

// Selective, lazy-loaded WebGL vault lattice: an obsidian core framed by dual counter-rotating
// cryptographic rings and drifting hash nodes. Falls back to the SVG vector if WebGL fails.
export function VaultLatticeCanvas({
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
    const height = Math.max(container.clientHeight, 220);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setSize(width, height, false);
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.className = 'block size-full';
    renderer.domElement.setAttribute('aria-hidden', 'true');
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    camera.position.set(0, 0.15, 5.4);

    // Subtle studio lighting: cool cerulean key + rose rim highlight + soft ambient fill.
    const ambient = new THREE.AmbientLight(0xdbeafe, 0.75);
    const keyLight = new THREE.DirectionalLight(0x38bdf8, 2.4);
    keyLight.position.set(3.5, 4, 5);
    const rimLight = new THREE.PointLight(0xff2e88, 2.2, 12);
    rimLight.position.set(-3.2, -2.1, 2.6);
    scene.add(ambient, keyLight, rimLight);

    const assembly = new THREE.Group();
    scene.add(assembly);

    // 1. Obsidian faceted vault core
    const coreGeo = new THREE.IcosahedronGeometry(0.96, 0);
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0x101319,
      metalness: 0.78,
      roughness: 0.28,
      flatShading: true,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    assembly.add(coreMesh);

    // 2. Cryptographic wireframe shell around the core
    const shellGeo = new THREE.IcosahedronGeometry(1.06, 0);
    const shellWireMat = new THREE.MeshBasicMaterial({
      color: 0x2a9df4,
      wireframe: true,
      transparent: true,
      opacity: 0.34,
    });
    const shellMesh = new THREE.Mesh(shellGeo, shellWireMat);
    assembly.add(shellMesh);

    // 3. Outer anodized cerulean lock ring
    const outerRingGeo = new THREE.TorusGeometry(1.52, 0.022, 16, 96);
    const outerRingMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.8,
    });
    const outerRing = new THREE.Mesh(outerRingGeo, outerRingMat);
    outerRing.rotation.x = Math.PI * 0.32;
    outerRing.rotation.y = Math.PI * 0.14;
    assembly.add(outerRing);

    // 4. Inner neon-rose verification ring
    const innerRingGeo = new THREE.TorusGeometry(1.86, 0.014, 16, 96);
    const innerRingMat = new THREE.MeshBasicMaterial({
      color: 0xff2e88,
      transparent: true,
      opacity: 0.45,
    });
    const innerRing = new THREE.Mesh(innerRingGeo, innerRingMat);
    innerRing.rotation.x = -Math.PI * 0.24;
    innerRing.rotation.z = Math.PI * 0.18;
    assembly.add(innerRing);

    // 5. Three orbiting hash-block nodes on the outer ring plane
    const nodeGeo = new THREE.OctahedronGeometry(0.085, 0);
    const nodeMat = new THREE.MeshBasicMaterial({ color: 0x34d399 });
    const nodes: THREE.Mesh[] = [];
    for (let i = 0; i < 3; i++) {
      const node = new THREE.Mesh(nodeGeo, nodeMat);
      const angle = (i * Math.PI * 2) / 3;
      node.position.set(Math.cos(angle) * 1.52, Math.sin(angle) * 1.52, 0);
      outerRing.add(node);
      nodes.push(node);
    }

    // 6. Lightweight starfield/cipher-dust particles
    const particleCount = 72;
    const positions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      const r = 2.1 + (i % 7) * 0.22;
      const theta = i * 2.39996;
      const phi = Math.acos(1 - (2 * (i + 0.5)) / particleCount);
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      positions[i * 3 + 2] = r * Math.cos(phi) * 0.65;
    }
    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(positions, 3),
    );
    const particleMat = new THREE.PointsMaterial({
      color: 0x93c5fd,
      size: 0.032,
      transparent: true,
      opacity: 0.55,
    });
    const particles = new THREE.Points(particleGeo, particleMat);
    scene.add(particles);

    let pointerX = 0;
    let pointerY = 0;
    let inViewport = true;
    let frameId = 0;
    let disposed = false;

    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const rect = container.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      pointerX = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      pointerY = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    };
    const handlePointerLeave = () => {
      pointerX = 0;
      pointerY = 0;
    };
    container.addEventListener('pointermove', handlePointerMove);
    container.addEventListener('pointerleave', handlePointerLeave);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      if (!disposed) onFallback();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry || disposed) return;
      const w = Math.max(entry.contentRect.width, 240);
      const h = Math.max(entry.contentRect.height, 220);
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
        coreMesh.rotation.y = t * 0.28;
        coreMesh.rotation.x = t * 0.16;
        shellMesh.rotation.y = -t * 0.18;
        outerRing.rotation.z = t * 0.35;
        innerRing.rotation.z = -t * 0.25;
        particles.rotation.y = t * 0.05;

        const targetX = prefersReduced ? 0 : -pointerY * 0.22;
        const targetY = prefersReduced ? 0 : pointerX * 0.28;
        assembly.rotation.x += (targetX - assembly.rotation.x) * 0.06;
        assembly.rotation.y += (targetY - assembly.rotation.y) * 0.06;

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
      renderer.domElement.removeEventListener(
        'webglcontextlost',
        handleContextLost,
      );
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      coreGeo.dispose();
      coreMat.dispose();
      shellGeo.dispose();
      shellWireMat.dispose();
      outerRingGeo.dispose();
      outerRingMat.dispose();
      innerRingGeo.dispose();
      innerRingMat.dispose();
      nodeGeo.dispose();
      nodeMat.dispose();
      particleGeo.dispose();
      particleMat.dispose();
      renderer.dispose();
    };
  }, [onFallback]);

  return <div ref={containerRef} className="h-[260px] w-full sm:h-[320px]" />;
}
