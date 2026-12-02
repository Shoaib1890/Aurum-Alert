'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Rotate3d, Sparkles } from 'lucide-react';
import { MetalType } from '@/types/bullion';

interface BullionVaultCanvasProps {
  activeMetal?: MetalType;
  onMetalChange?: (metal: MetalType) => void;
}

const SPECIMEN_INFO: Record<
  MetalType,
  { label: string; title: string; code: string; spec: string }
> = {
  gold_24k: {
    label: '24K',
    title: '24K Fine Gold',
    code: 'XAU · 999.9',
    spec: '10g Investment Ingot',
  },
  gold_22k: {
    label: '22K',
    title: '22K Crown Gold',
    code: 'XAU · 916.0',
    spec: '10g Hallmark Standard',
  },
  silver: {
    label: 'Silver',
    title: 'Fine Silver 999',
    code: 'XAG · 999.0',
    spec: '1000g Cast Kilo Bar',
  },
};

export function BullionVaultCanvas({
  activeMetal = 'gold_24k',
  onMetalChange,
}: BullionVaultCanvasProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [selectedMetal, setSelectedMetal] = useState<MetalType>(activeMetal);
  const [isRotating, setIsRotating] = useState(true);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    setSelectedMetal(activeMetal);
  }, [activeMetal]);

  useEffect(() => {
    const currentMount = mountRef.current;
    if (!currentMount) return;

    const width = currentMount.clientWidth || 360;
    const height = currentMount.clientHeight || 380;

    // 1. Scene, Camera, Renderer
    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x11231d, 0.04);

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 100);
    camera.position.set(0, 0.35, 4.35);
    camera.lookAt(0, 0, 0);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.24;

    currentMount.appendChild(renderer.domElement);

    // 2. Texture Generator for Ingot Hallmark
    const createIngotTexture = (metal: MetalType) => {
      const canvas = document.createElement('canvas');
      canvas.width = 1024;
      canvas.height = 512;
      const ctx = canvas.getContext('2d')!;

      const grad = ctx.createLinearGradient(0, 0, 1024, 512);
      if (metal === 'silver') {
        grad.addColorStop(0, '#E8EEF2');
        grad.addColorStop(0.5, '#CBD5DC');
        grad.addColorStop(1, '#94A3AE');
      } else if (metal === 'gold_22k') {
        grad.addColorStop(0, '#F59E0B');
        grad.addColorStop(0.5, '#D97706');
        grad.addColorStop(1, '#B45309');
      } else {
        grad.addColorStop(0, '#FDE047');
        grad.addColorStop(0.5, '#EAB308');
        grad.addColorStop(1, '#CA8A04');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1024, 512);

      ctx.strokeStyle = 'rgba(0,0,0,0.45)';
      ctx.lineWidth = 8;
      ctx.strokeRect(40, 40, 944, 432);

      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx.lineWidth = 4;
      ctx.strokeRect(48, 48, 928, 416);

      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
      ctx.shadowColor = 'rgba(255, 255, 255, 0.4)';
      ctx.shadowOffsetX = 1;
      ctx.shadowOffsetY = 2;
      ctx.shadowBlur = 1;

      ctx.font = 'bold 54px monospace';
      ctx.fillText('AURUM ALERT', 512, 130);

      ctx.beginPath();
      ctx.arc(512, 230, 50, 0, Math.PI * 2);
      ctx.lineWidth = 6;
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.6)';
      ctx.stroke();

      ctx.font = 'bold 26px sans-serif';
      ctx.fillText('★ 999 ★', 512, 238);

      ctx.font = 'bold 44px sans-serif';
      if (metal === 'silver') {
        ctx.fillText('FINE SILVER 999.0', 512, 340);
        ctx.font = '32px sans-serif';
        ctx.fillText('NET WEIGHT 1000g • KILO BAR', 512, 395);
      } else if (metal === 'gold_22k') {
        ctx.fillText('STANDARD GOLD 916.0', 512, 340);
        ctx.font = '32px sans-serif';
        ctx.fillText('NET WEIGHT 10g • 22 KARAT', 512, 395);
      } else {
        ctx.fillText('FINE GOLD 999.9', 512, 340);
        ctx.font = '32px sans-serif';
        ctx.fillText('NET WEIGHT 10g • 24 KARAT', 512, 395);
      }

      ctx.font = '22px monospace';
      ctx.fillText('SERIES 2026-IST • ASSAY CERTIFIED', 512, 445);

      const texture = new THREE.CanvasTexture(canvas);
      texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
      return texture;
    };

    // 3. Trapezoidal Cast Ingot Geometry
    const shape = new THREE.Shape();
    const l = 1.35;
    const w = 0.75;
    const r = 0.08;
    shape.moveTo(-l + r, -w);
    shape.lineTo(l - r, -w);
    shape.quadraticCurveTo(l, -w, l, -w + r);
    shape.lineTo(l, w - r);
    shape.quadraticCurveTo(l, w, l - r, w);
    shape.lineTo(-l + r, w);
    shape.quadraticCurveTo(-l, w, -l, w - r);
    shape.lineTo(-l, -w + r);
    shape.quadraticCurveTo(-l, -w, -l + r, -w);

    const extrudeSettings: THREE.ExtrudeGeometryOptions = {
      depth: 0.5,
      bevelEnabled: true,
      bevelSegments: 6,
      steps: 2,
      bevelSize: 0.07,
      bevelThickness: 0.07,
    };

    const geometry = new THREE.ExtrudeGeometry(shape, extrudeSettings);
    geometry.center();

    // 4. Metal Physical Materials
    const texture = createIngotTexture(selectedMetal);

    const getMaterialConfig = (metal: MetalType) => {
      if (metal === 'silver') {
        return {
          color: 0xdce5e8,
          metalness: 0.96,
          roughness: 0.16,
          clearcoat: 0.42,
          clearcoatRoughness: 0.15,
        };
      }
      if (metal === 'gold_22k') {
        return {
          color: 0xeba832,
          metalness: 0.94,
          roughness: 0.19,
          clearcoat: 0.35,
          clearcoatRoughness: 0.2,
        };
      }
      return {
        color: 0xf6c535,
        metalness: 0.97,
        roughness: 0.15,
        clearcoat: 0.45,
        clearcoatRoughness: 0.12,
      };
    };

    const matConfig = getMaterialConfig(selectedMetal);
    const material = new THREE.MeshPhysicalMaterial({
      ...matConfig,
      map: texture,
      reflectivity: 0.9,
    });

    const ingotMesh = new THREE.Mesh(geometry, material);
    ingotMesh.rotation.x = -Math.PI / 5;
    ingotMesh.rotation.y = Math.PI / 6;
    ingotMesh.position.set(0, 0, 0);
    scene.add(ingotMesh);

    // 5. Subtle Botanical Dust Particles
    const particleCount = 44;
    const particleGeometry = new THREE.BufferGeometry();
    const positions = new Float32Array(particleCount * 3);

    for (let i = 0; i < particleCount * 3; i += 3) {
      positions[i] = (Math.random() - 0.5) * 5;
      positions[i + 1] = (Math.random() - 0.5) * 4;
      positions[i + 2] = (Math.random() - 0.5) * 3;
    }
    particleGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const particleMaterial = new THREE.PointsMaterial({
      color: selectedMetal === 'silver' ? 0xcfe3d8 : 0xe9cf8e,
      size: 0.032,
      transparent: true,
      opacity: 0.48,
    });
    const particles = new THREE.Points(particleGeometry, particleMaterial);
    scene.add(particles);

    // 6. Serene Vault Lighting
    const ambientLight = new THREE.AmbientLight(0xeef5f0, 1.45);
    scene.add(ambientLight);

    const keyLight = new THREE.DirectionalLight(0xfff9ea, 3.5);
    keyLight.position.set(3, 4, 3);
    scene.add(keyLight);

    const rimLight = new THREE.PointLight(0x8bc7ac, 2.3, 10);
    rimLight.position.set(-4, 2, -2);
    scene.add(rimLight);

    const bounceLight = new THREE.PointLight(0xd9b15f, 1.6, 8);
    bounceLight.position.set(0, -3, 2);
    scene.add(bounceLight);

    // 7. Mouse & Touch Drag Interactive Rotation
    let isDragging = false;
    let previousMousePosition = { x: 0, y: 0 };

    const onMouseDown = (e: MouseEvent) => {
      isDragging = true;
      previousMousePosition = { x: e.clientX, y: e.clientY };
    };

    const onMouseMove = (e: MouseEvent) => {
      if (!isDragging) return;
      const deltaX = e.clientX - previousMousePosition.x;
      const deltaY = e.clientY - previousMousePosition.y;

      ingotMesh.rotation.y += deltaX * 0.01;
      ingotMesh.rotation.x += deltaY * 0.01;

      previousMousePosition = { x: e.clientX, y: e.clientY };
    };

    const onMouseUp = () => {
      isDragging = false;
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 1) {
        isDragging = true;
        previousMousePosition = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!isDragging || e.touches.length !== 1) return;
      const deltaX = e.touches[0].clientX - previousMousePosition.x;
      const deltaY = e.touches[0].clientY - previousMousePosition.y;

      ingotMesh.rotation.y += deltaX * 0.012;
      ingotMesh.rotation.x += deltaY * 0.012;

      previousMousePosition = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    };

    const domElement = renderer.domElement;
    domElement.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);

    domElement.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', onMouseUp);

    // 8. Animation Loop
    let animationFrameId: number;
    const clock = new THREE.Clock();

    const animate = () => {
      animationFrameId = requestAnimationFrame(animate);
      const elapsedTime = clock.getElapsedTime();

      if (isRotating && !isDragging) {
        ingotMesh.rotation.y += 0.005;
        ingotMesh.position.y = Math.sin(elapsedTime * 1.2) * 0.04;
      }

      particles.rotation.y = elapsedTime * 0.022;
      renderer.render(scene, camera);
    };

    animate();
    setIsLoaded(true);

    const handleResize = () => {
      if (!currentMount) return;
      const newW = currentMount.clientWidth;
      const newH = currentMount.clientHeight;
      camera.aspect = newW / newH;
      camera.updateProjectionMatrix();
      camera.lookAt(0, 0, 0);
      renderer.setSize(newW, newH);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(animationFrameId);
      domElement.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      domElement.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onMouseUp);
      window.removeEventListener('resize', handleResize);
      if (renderer.domElement.parentNode === currentMount) {
        currentMount.removeChild(renderer.domElement);
      }
      renderer.dispose();
      geometry.dispose();
      material.dispose();
      texture.dispose();
    };
  }, [selectedMetal, isRotating]);

  const handleSelectMetal = (metal: MetalType) => {
    setSelectedMetal(metal);
    if (onMetalChange) onMetalChange(metal);
  };

  const info = SPECIMEN_INFO[selectedMetal];

  return (
    <div className="relative flex flex-col items-center">
      {/* Sculptural Swiss Vault Arch Pedestal (Zero Boxy Outer Card!) */}
      <div className="relative w-full max-w-[440px] rounded-t-[200px] rounded-b-[28px] bg-gradient-to-b from-[#173028] via-[#11231D] to-[#0B1713] border border-sage-400/35 shadow-[0_32px_70px_-24px_rgba(12,26,21,0.55)] overflow-hidden">
        {/* Soft Architectural Overhead Vault Beam */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-64 h-44 rounded-full bg-jade-400/20 blur-3xl pointer-events-none" />
        <div className="absolute bottom-14 left-1/2 -translate-x-1/2 w-56 h-20 rounded-full bg-gold-300/15 blur-2xl pointer-events-none" />

        {/* Subtle Inner Hairline Arch Frame */}
        <div className="absolute inset-3 rounded-t-[188px] rounded-b-[20px] border border-sage-200/10 pointer-events-none" />

        {/* Top Specimen Hallmark Label inside the Arch Crown */}
        <div className="relative z-10 pt-8 pb-1 text-center pointer-events-none">
          <div className="text-[10px] font-mono uppercase tracking-[0.26em] text-gold-200/90">
            {info.code}
          </div>
          <div className="font-display text-sm font-semibold text-sage-100 mt-0.5">
            {info.title}
          </div>
        </div>

        {/* Dedicated 3D WebGL Canvas Stage */}
        <div className="w-full h-72 sm:h-80 cursor-grab active:cursor-grabbing relative flex items-center justify-center">
          {/* Dedicated empty mount div with ZERO React children */}
          <div ref={mountRef} className="w-full h-full absolute inset-0 overflow-hidden" />

          {!isLoaded && (
            <div className="flex flex-col items-center gap-2 text-sage-200 text-xs pointer-events-none z-10">
              <Sparkles className="w-5 h-5 text-gold-300 animate-spin" />
              <span>Preparing Specimen...</span>
            </div>
          )}
        </div>

        {/* Minimalist Integrated Plinth Control Bar */}
        <div className="relative z-10 px-6 pb-5 pt-3 border-t border-sage-200/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-4 text-xs font-mono">
            {(['gold_24k', 'gold_22k', 'silver'] as MetalType[]).map((metal) => {
              const isActive = selectedMetal === metal;
              return (
                <button
                  key={metal}
                  onClick={() => handleSelectMetal(metal)}
                  className={`pb-1 transition-all cursor-pointer border-b-2 ${
                    isActive
                      ? 'text-gold-200 border-gold-300 font-semibold'
                      : 'text-sage-400 border-transparent hover:text-sage-100'
                  }`}
                >
                  {SPECIMEN_INFO[metal].label}
                </button>
              );
            })}
          </div>

          <button
            onClick={() => setIsRotating(!isRotating)}
            title="Toggle 3D Auto-Rotation"
            className="inline-flex items-center gap-1.5 text-[11px] font-mono text-sage-300 hover:text-gold-200 transition-colors cursor-pointer"
          >
            <Rotate3d className="w-3.5 h-3.5" />
            <span>{isRotating ? '360°' : 'Paused'}</span>
          </button>
        </div>
      </div>

      {/* Whisper Caption under the Arch */}
      <p className="text-[11px] font-mono text-pine-600 mt-3 tracking-wide">
        Drag specimen to inspect hallmark • {info.spec}
      </p>
    </div>
  );
}
