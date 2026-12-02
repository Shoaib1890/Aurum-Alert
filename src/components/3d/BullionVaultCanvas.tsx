'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Rotate3d, Sparkles, Layers } from 'lucide-react';
import { MetalType } from '@/types/bullion';

interface BullionVaultCanvasProps {
  activeMetal?: MetalType;
  onMetalChange?: (metal: MetalType) => void;
}

const SPECIMEN_META: Record<
  MetalType,
  { title: string; subtitle: string; code: string; swatchClass: string; tag: string }
> = {
  gold_24k: {
    title: '24K Fine Gold — 999.9',
    subtitle: '10g Minted Investment Ingot',
    code: 'XAU-9999-10G',
    swatchClass: 'swatch-gold-24k',
    tag: '24K Ingot',
  },
  gold_22k: {
    title: '22K Crown Gold — 916',
    subtitle: '10g Hallmark Jewellery Standard',
    code: 'XAU-9160-10G',
    swatchClass: 'swatch-gold-22k',
    tag: '22K Crown',
  },
  silver: {
    title: 'Fine Silver — 999.0',
    subtitle: '1000g Cast Kilogram Bullion Bar',
    code: 'XAG-9990-1KG',
    swatchClass: 'swatch-silver-999',
    tag: 'Silver Kilo',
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

  // Keep internal state in sync with prop
  useEffect(() => {
    setSelectedMetal(activeMetal);
  }, [activeMetal]);

  useEffect(() => {
    const currentMount = mountRef.current;
    if (!currentMount) return;

    const width = currentMount.clientWidth || 360;
    const height = currentMount.clientHeight || 320;

    // 1. Scene, Camera, Renderer
    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x171411, 0.045);

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 100);
    camera.position.set(0, 0.35, 4.2);
    camera.lookAt(0, 0, 0);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;

    currentMount.appendChild(renderer.domElement);

    // 2. Texture Generator for Ingot Hallmark
    const createIngotTexture = (metal: MetalType) => {
      const canvas = document.createElement('canvas');
      canvas.width = 1024;
      canvas.height = 512;
      const ctx = canvas.getContext('2d')!;

      const grad = ctx.createLinearGradient(0, 0, 1024, 512);
      if (metal === 'silver') {
        grad.addColorStop(0, '#E2E8F0');
        grad.addColorStop(0.5, '#CBD5E1');
        grad.addColorStop(1, '#94A3B8');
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

      // Engraved border bevel line
      ctx.strokeStyle = 'rgba(0,0,0,0.45)';
      ctx.lineWidth = 8;
      ctx.strokeRect(40, 40, 944, 432);

      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx.lineWidth = 4;
      ctx.strokeRect(48, 48, 928, 416);

      // Hallmark Text Engraving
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
          color: 0xd8e0ea,
          metalness: 0.96,
          roughness: 0.16,
          clearcoat: 0.4,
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

    // 5. Subtle Warm Gallery Dust Particles
    const particleCount = 48;
    const particleGeometry = new THREE.BufferGeometry();
    const positions = new Float32Array(particleCount * 3);

    for (let i = 0; i < particleCount * 3; i += 3) {
      positions[i] = (Math.random() - 0.5) * 5;
      positions[i + 1] = (Math.random() - 0.5) * 4;
      positions[i + 2] = (Math.random() - 0.5) * 3;
    }
    particleGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const particleMaterial = new THREE.PointsMaterial({
      color: selectedMetal === 'silver' ? 0xe2e8f0 : 0xead19c,
      size: 0.035,
      transparent: true,
      opacity: 0.55,
    });
    const particles = new THREE.Points(particleGeometry, particleMaterial);
    scene.add(particles);

    // 6. Gallery Lighting Setup
    const ambientLight = new THREE.AmbientLight(0xfff5e4, 1.5);
    scene.add(ambientLight);

    const keyLight = new THREE.DirectionalLight(0xfffae6, 3.6);
    keyLight.position.set(3, 4, 3);
    scene.add(keyLight);

    const rimLight = new THREE.PointLight(0xe6d5b8, 2.2, 10);
    rimLight.position.set(-4, 2, -2);
    scene.add(rimLight);

    const bounceLight = new THREE.PointLight(0xd9a84e, 1.8, 8);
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

      particles.rotation.y = elapsedTime * 0.025;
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

  const currentMeta = SPECIMEN_META[selectedMetal];

  return (
    <div className="editorial-card rounded-[28px] p-5 sm:p-6 relative overflow-hidden">
      {/* Editorial Card Header (FrameVault-inspired gallery header) */}
      <div className="flex items-start justify-between gap-3 mb-4">
        <div>
          <div className="text-[10px] font-sans font-semibold uppercase tracking-[0.18em] text-bronze-500">
            Assay Specimen Vault
          </div>
          <h3 className="font-serif text-xl font-bold text-obsidian-950 mt-0.5">
            {currentMeta.title}
          </h3>
          <p className="text-xs text-obsidian-500 mt-0.5">{currentMeta.subtitle}</p>
        </div>

        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200/80 text-emerald-800 text-[11px] font-medium shrink-0">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
          Live
        </span>
      </div>

      {/* Warm Obsidian Velvet Museum Stage for 3D Specimen */}
      <div className="w-full h-72 sm:h-80 rounded-2xl bg-gradient-to-br from-[#231E18] via-[#171411] to-[#110F0D] border border-obsidian-800/40 cursor-grab active:cursor-grabbing relative flex items-center justify-center overflow-hidden shadow-inner">
        {/* Subtle gallery overhead spotlight */}
        <div className="absolute -top-12 left-1/2 -translate-x-1/2 w-64 h-36 rounded-full bg-bronze-300/15 blur-3xl pointer-events-none" />

        {/* Dedicated WebGL canvas mount container with ZERO React children */}
        <div ref={mountRef} className="w-full h-full absolute inset-0 overflow-hidden" />

        {/* React-controlled loading overlay */}
        {!isLoaded && (
          <div className="flex flex-col items-center gap-2 text-alabaster-300 text-xs pointer-events-none z-10">
            <Sparkles className="w-5 h-5 text-bronze-300 animate-spin" />
            <span>Preparing 3D Specimen...</span>
          </div>
        )}
      </div>

      {/* Metallic Swatch Tabs */}
      <div className="grid grid-cols-3 gap-2.5 mt-4">
        {(['gold_24k', 'gold_22k', 'silver'] as MetalType[]).map((metal) => {
          const item = SPECIMEN_META[metal];
          const isActive = selectedMetal === metal;
          return (
            <button
              key={metal}
              onClick={() => handleSelectMetal(metal)}
              className={`group text-left p-2.5 rounded-xl border transition-all cursor-pointer ${
                isActive
                  ? 'bg-alabaster-100 border-bronze-400 shadow-xs'
                  : 'bg-white border-alabaster-300/80 hover:border-bronze-300 hover:bg-alabaster-50'
              }`}
            >
              <div className={`h-2.5 w-full rounded-md mb-2 ${item.swatchClass}`} />
              <div className="text-xs font-semibold text-obsidian-950 leading-tight">
                {item.tag}
              </div>
              <div className="text-[10px] font-mono text-obsidian-500 mt-0.5">
                {metal === 'silver' ? '1000g' : '10g'}
              </div>
            </button>
          );
        })}
      </div>

      {/* Signature Dark Espresso Bottom Anchor Bar */}
      <div className="mt-4 rounded-2xl bg-obsidian-950 text-alabaster-100 px-4 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-obsidian-800 flex items-center justify-center text-bronze-300 shrink-0">
            <Layers className="w-4 h-4" />
          </div>
          <div>
            <div className="text-[10px] font-mono uppercase tracking-wider text-obsidian-400">
              Interactive 360° Inspect
            </div>
            <div className="text-xs font-mono text-alabaster-100 tracking-wide">
              {currentMeta.code}
            </div>
          </div>
        </div>

        <button
          onClick={() => setIsRotating(!isRotating)}
          title="Toggle 3D Auto-Rotation"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-obsidian-800 hover:bg-obsidian-700 border border-obsidian-700 text-bronze-200 text-[11px] font-mono transition-colors cursor-pointer"
        >
          <Rotate3d className="w-3.5 h-3.5" />
          <span>{isRotating ? 'Spinning' : 'Static'}</span>
        </button>
      </div>
    </div>
  );
}
