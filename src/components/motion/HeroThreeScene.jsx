import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useTheme } from '@/context/ThemeContext';

export default function HeroThreeScene() {
  const containerRef = useRef(null);
  const { theme, motionEnabled } = useTheme();
  const matRefs = useRef({
    ring1: null,
    ring2: null,
    core: null,
    particles: null,
  });

  useEffect(() => {
    const el = containerRef.current;
    if (!el || !motionEnabled) return undefined;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
    } catch {
      return undefined;
    }

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, el.clientWidth / Math.max(el.clientHeight, 1), 0.1, 100);
    camera.position.set(0, 0, 10.5);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(el.clientWidth, el.clientHeight);
    el.appendChild(renderer.domElement);

    const isDark = theme === 'dark';
    const accentHex = isDark ? 0x22b89f : 0x0b7a69;
    const secondaryHex = isDark ? 0x7ae4d1 : 0x2d6d61;

    const group = new THREE.Group();
    group.position.set(2.3, 0.2, 0);
    scene.add(group);

    // Wireframe geodesic core + 2 nested orbital meridian rings
    const icoGeom = new THREE.IcosahedronGeometry(2.0, 1);
    const coreMat = new THREE.MeshBasicMaterial({
      color: accentHex,
      wireframe: true,
      transparent: true,
      opacity: isDark ? 0.14 : 0.12,
    });
    const coreMesh = new THREE.Mesh(icoGeom, coreMat);
    group.add(coreMesh);

    const torus1Geom = new THREE.TorusGeometry(2.9, 0.018, 12, 96);
    const ring1Mat = new THREE.MeshBasicMaterial({
      color: accentHex,
      transparent: true,
      opacity: isDark ? 0.28 : 0.22,
    });
    const ring1 = new THREE.Mesh(torus1Geom, ring1Mat);
    ring1.rotation.x = Math.PI * 0.34;
    ring1.rotation.y = Math.PI * 0.18;
    group.add(ring1);

    const torus2Geom = new THREE.TorusGeometry(3.65, 0.014, 12, 96);
    const ring2Mat = new THREE.MeshBasicMaterial({
      color: secondaryHex,
      transparent: true,
      opacity: isDark ? 0.2 : 0.16,
    });
    const ring2 = new THREE.Mesh(torus2Geom, ring2Mat);
    ring2.rotation.x = -Math.PI * 0.28;
    ring2.rotation.y = Math.PI * 0.42;
    group.add(ring2);

    // Subtle 3D star / coordinate points
    const count = 90;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      positions[i * 3] = (Math.random() - 0.5) * 16;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 9;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 6;
    }
    const pGeom = new THREE.BufferGeometry();
    pGeom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const pMat = new THREE.PointsMaterial({
      color: accentHex,
      size: 0.055,
      transparent: true,
      opacity: isDark ? 0.42 : 0.3,
    });
    const points = new THREE.Points(pGeom, pMat);
    scene.add(points);

    matRefs.current = { ring1: ring1Mat, ring2: ring2Mat, core: coreMat, particles: pMat };

    let targetX = 0;
    let targetY = 0;
    const onPointer = (e) => {
      targetX = (e.clientX / Math.max(window.innerWidth, 1) - 0.5) * 0.45;
      targetY = (e.clientY / Math.max(window.innerHeight, 1) - 0.5) * 0.35;
    };
    window.addEventListener('pointermove', onPointer, { passive: true });

    const onResize = () => {
      if (!el || !renderer) return;
      camera.aspect = el.clientWidth / Math.max(el.clientHeight, 1);
      camera.updateProjectionMatrix();
      renderer.setSize(el.clientWidth, el.clientHeight);
    };
    window.addEventListener('resize', onResize);

    let rafId = 0;
    const clock = new THREE.Clock();
    const animate = () => {
      const elapsed = clock.getElapsedTime();
      coreMesh.rotation.y = elapsed * 0.14;
      coreMesh.rotation.x = Math.sin(elapsed * 0.22) * 0.15;
      ring1.rotation.z = elapsed * 0.18;
      ring2.rotation.z = -elapsed * 0.12;
      points.rotation.y = elapsed * 0.03;

      group.rotation.y += (targetX - group.rotation.y) * 0.04;
      group.rotation.x += (-targetY - group.rotation.x) * 0.04;

      renderer.render(scene, camera);
      rafId = window.requestAnimationFrame(animate);
    };
    rafId = window.requestAnimationFrame(animate);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onPointer);
      window.removeEventListener('resize', onResize);
      icoGeom.dispose();
      coreMat.dispose();
      torus1Geom.dispose();
      ring1Mat.dispose();
      torus2Geom.dispose();
      ring2Mat.dispose();
      pGeom.dispose();
      pMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === el) {
        el.removeChild(renderer.domElement);
      }
      matRefs.current = { ring1: null, ring2: null, core: null, particles: null };
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [motionEnabled]);

  useEffect(() => {
    const isDark = theme === 'dark';
    const accentHex = isDark ? 0x22b89f : 0x0b7a69;
    const secondaryHex = isDark ? 0x7ae4d1 : 0x2d6d61;
    const { ring1, ring2, core, particles } = matRefs.current;
    if (core) {
      core.color.setHex(accentHex);
      core.opacity = isDark ? 0.14 : 0.12;
    }
    if (ring1) {
      ring1.color.setHex(accentHex);
      ring1.opacity = isDark ? 0.28 : 0.22;
    }
    if (ring2) {
      ring2.color.setHex(secondaryHex);
      ring2.opacity = isDark ? 0.2 : 0.16;
    }
    if (particles) {
      particles.color.setHex(accentHex);
      particles.opacity = isDark ? 0.42 : 0.3;
    }
  }, [theme]);

  return <div ref={containerRef} className="ts-hero-three" aria-hidden="true" />;
}
