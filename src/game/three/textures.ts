import * as THREE from 'three';
import { ArenaId } from '../../types/game';

export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.55)');
  grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.22)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createArenaFloorTexture(
  arenaId: ArenaId,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  if (arenaId === 'indian_home') {
    // Warm cream & terracotta diamond/square floor tiles
    ctx.fillStyle = '#F5E6D3';
    ctx.fillRect(0, 0, 512, 512);
    const tile = 128;
    for (let y = 0; y < 512; y += tile) {
      for (let x = 0; x < 512; x += tile) {
        const alt = ((x + y) / tile) % 2 === 0;
        ctx.fillStyle = alt ? '#F3DFC8' : '#E5C3A6';
        ctx.fillRect(x, y, tile, tile);
        ctx.strokeStyle = '#C99E7A';
        ctx.lineWidth = 4;
        ctx.strokeRect(x, y, tile, tile);
        // Decorative diamond motif
        ctx.fillStyle = '#D97757';
        ctx.beginPath();
        ctx.moveTo(x + tile / 2, y + tile / 2 - 12);
        ctx.lineTo(x + tile / 2 + 12, y + tile / 2);
        ctx.lineTo(x + tile / 2, y + tile / 2 + 12);
        ctx.lineTo(x + tile / 2 - 12, y + tile / 2);
        ctx.closePath();
        ctx.fill();
      }
    }
  } else if (arenaId === 'garden') {
    // Lush lawn grass stripes with subtle clover flecks
    ctx.fillStyle = '#4ADE80';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 512; i += 64) {
      ctx.fillStyle = (i / 64) % 2 === 0 ? '#22C55E' : '#34D399';
      ctx.fillRect(i, 0, 64, 512);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    for (let i = 0; i < 120; i++) {
      const rx = (i * 73) % 512;
      const ry = (i * 139) % 512;
      ctx.beginPath();
      ctx.arc(rx, ry, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (arenaId === 'playground') {
    // Bright sports court rubberized tiles
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(0, 0, 512, 512);
    ctx.fillStyle = '#FB923C';
    ctx.fillRect(24, 24, 464, 464);
    ctx.strokeStyle = '#FEF3C7';
    ctx.lineWidth = 8;
    ctx.strokeRect(24, 24, 464, 464);
    ctx.beginPath();
    ctx.arc(256, 256, 80, 0, Math.PI * 2);
    ctx.stroke();
  } else if (arenaId === 'office') {
    // Polished modern executive wood/granite parquet
    ctx.fillStyle = '#CBD5E1';
    ctx.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 64) {
      for (let x = 0; x < 512; x += 128) {
        const shift = ((y / 64) % 2) * 64;
        ctx.fillStyle = ((x + y) / 64) % 2 === 0 ? '#E2E8F0' : '#CBD5E1';
        ctx.fillRect((x + shift) % 512, y, 126, 62);
      }
    }
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 2;
    for (let y = 0; y < 512; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
    }
  } else {
    // Fun Playground Arena - vibrant interlocking foam playmat
    const colors = ['#38BDF8', '#FACC15', '#FB7185', '#4ADE80'];
    const size = 128;
    for (let y = 0; y < 512; y += size) {
      for (let x = 0; x < 512; x += size) {
        const idx = ((x / size) + (y / size)) % colors.length;
        ctx.fillStyle = colors[idx];
        ctx.fillRect(x, y, size, size);
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 6;
        ctx.strokeRect(x + 3, y + 3, size - 6, size - 6);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(arenaId === 'playground' ? 2 : 5, arenaId === 'playground' ? 2 : 5);
  tex.anisotropy = Math.min(maxAnisotropy, 8);
  return tex;
}
