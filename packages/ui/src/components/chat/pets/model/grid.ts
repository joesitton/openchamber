import * as THREE from 'three';
import type { SheetPoint } from './face';
import { clamp } from './motion';
import { mesh, toon, type Color, type Part } from './parts';

type Grid = {
  columns: number;
  rows: number;
  at: SheetPoint;
  paint: (u: number, v: number) => Color;
  skip?: (u: number, v: number) => boolean;
  runsDown?: boolean;
};

export const painted = ({ columns, rows, at, paint, skip, runsDown = false }: Grid): Part => {
  const position: number[] = [];
  for (let row = 0; row <= rows; row += 1) for (let column = 0; column <= columns; column += 1) {
    const { x, y, z } = at((column / columns) * 2 - 1, row / rows);
    position.push(x, y, z);
  }
  const index: number[] = [];
  const colors: number[] = [];
  const color = new THREE.Color();
  for (let row = 0; row < rows; row += 1) for (let column = 0; column < columns; column += 1) {
    const [u, v] = [((column + 0.5) / columns) * 2 - 1, (row + 0.5) / rows];
    if (skip?.(u, v)) continue;
    const a = row * (columns + 1) + column;
    const [next, below, across] = [a + 1, a + columns + 1, a + columns + 2];
    if (runsDown) index.push(a, below, next, next, below, across);
    else index.push(a, next, below, next, across, below);
    const { r, g, b } = color.set(paint(u, v));
    for (let i = 0; i < 6; i += 1) colors.push(r, g, b);
  }
  const shared = new THREE.BufferGeometry();
  shared.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  shared.setIndex(index);
  shared.computeVertexNormals();
  const geometry = shared.toNonIndexed();
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const material = toon('#ffffff', THREE.DoubleSide);
  material.vertexColors = true;
  return mesh(geometry, material);
};

export const banded = (v: number, edges: readonly number[], shares: readonly number[]): number => {
  let i = 0;
  while (i < shares.length - 2 && v > shares[i + 1]) i += 1;
  return edges[i] + (edges[i + 1] - edges[i]) * clamp((v - shares[i]) / (shares[i + 1] - shares[i]));
};
