"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";

export function AnimatedBackground() {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 100);
    camera.position.set(0, 0, 4.2);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setClearColor(0x05060a, 1);
    container.appendChild(renderer.domElement);

    const geometry = new THREE.PlaneGeometry(6, 4, 160, 120);
    const material = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uColorA: { value: new THREE.Color("#0b1020") },
        uColorB: { value: new THREE.Color("#1b2a55") },
        uColorC: { value: new THREE.Color("#6b2cff") }
      },
      vertexShader: `
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec3 pos = position;
          float wave = sin(pos.x * 2.2 + uTime * 0.5) * 0.12;
          wave += cos(pos.y * 2.5 + uTime * 0.4) * 0.1;
          pos.z += wave;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        uniform vec3 uColorC;
        varying vec2 vUv;
        void main() {
          float glow = smoothstep(0.15, 1.0, vUv.y) * 0.65;
          float pulse = 0.5 + 0.5 * sin(uTime * 0.6 + vUv.x * 3.14);
          vec3 color = mix(uColorA, uColorB, vUv.y + 0.15 * sin(uTime + vUv.x * 2.0));
          color = mix(color, uColorC, glow * pulse);
          gl_FragColor = vec4(color, 1.0);
        }
      `
    });

    const plane = new THREE.Mesh(geometry, material);
    scene.add(plane);

    const particleCount = 220;
    const particles = new THREE.BufferGeometry();
    const positions = new Float32Array(particleCount * 3);
    const speeds = new Float32Array(particleCount);

    for (let i = 0; i < particleCount; i += 1) {
      positions[i * 3] = (Math.random() - 0.5) * 6;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 4;
      positions[i * 3 + 2] = Math.random() * 1.5 + 0.5;
      speeds[i] = Math.random() * 0.4 + 0.1;
    }

    particles.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const particleMaterial = new THREE.PointsMaterial({
      color: new THREE.Color("#7dd3fc"),
      size: 0.03,
      transparent: true,
      opacity: 0.65
    });

    const points = new THREE.Points(particles, particleMaterial);
    scene.add(points);

    let animationFrame = 0;
    const clock = new THREE.Clock();

    const handleResize = () => {
      if (!container) return;
      const width = container.clientWidth;
      const height = container.clientHeight;
      renderer.setSize(width, height);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };

    const animate = () => {
      const elapsed = clock.getElapsedTime();
      material.uniforms.uTime.value = elapsed;

      const positionAttr = particles.getAttribute("position") as THREE.BufferAttribute;
      for (let i = 0; i < particleCount; i += 1) {
        const y = positionAttr.getY(i) + speeds[i] * 0.002;
        positionAttr.setY(i, y > 2 ? -2 : y);
      }
      positionAttr.needsUpdate = true;

      renderer.render(scene, camera);
      animationFrame = requestAnimationFrame(animate);
    };

    handleResize();
    animate();
    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
      cancelAnimationFrame(animationFrame);
      renderer.dispose();
      geometry.dispose();
      material.dispose();
      particles.dispose();
      particleMaterial.dispose();
      if (renderer.domElement.parentElement) {
        renderer.domElement.parentElement.removeChild(renderer.domElement);
      }
    };
  }, []);

  return <div className="background-canvas" ref={containerRef} aria-hidden="true" />;
}
