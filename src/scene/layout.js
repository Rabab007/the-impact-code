export const LAYOUTS = {
  wide: [
    [-3.05, 1.28, -0.2],
    [-1.52, 1.62, 0.28],
    [0.02, 1.78, -0.02],
    [1.56, 1.58, 0.32],
    [3.08, 1.24, -0.16],
    [-2.28, -0.18, 0.48],
    [-0.74, -0.42, 0.78],
    [0.86, -0.36, 0.66],
    [2.38, -0.14, 0.38],
  ],
  square: [
    [-2.25, 1.48, 0.05],
    [-0.75, 1.72, 0.36],
    [0.78, 1.68, 0.28],
    [2.28, 1.42, 0.02],
    [-2.05, -0.08, 0.42],
    [-0.68, -0.32, 0.72],
    [0.72, -0.28, 0.64],
    [2.08, -0.05, 0.34],
    [0.02, 0.58, 0.95],
  ],
  tall: [
    [-1.02, 2.28, 0.05],
    [0.02, 2.48, 0.38],
    [1.04, 2.24, 0.08],
    [-1.08, 0.78, 0.22],
    [0.02, 0.96, 0.55],
    [1.08, 0.74, 0.18],
    [-1.02, -0.72, 0.16],
    [0.02, -0.52, 0.48],
    [1.02, -0.76, 0.12],
  ],
};

export function layoutCategory(aspect) {
  if (aspect < 0.92) return 'tall';
  if (aspect < 1.35) return 'square';
  return 'wide';
}

export function cameraFor(category) {
  if (category === 'tall') return { pos: [0, 0.82, 8.15], look: [0, 0.78, 0], fov: 50 };
  if (category === 'square') return { pos: [0, 0.68, 9.35], look: [0, 0.62, 0], fov: 44 };
  return { pos: [0, 0.58, 10.15], look: [0, 0.58, 0], fov: 38 };
}

export function introCamera(category) {
  const pose = cameraFor(category);
  return {
    pos: [pose.pos[0], pose.pos[1] + 0.05, pose.pos[2] + 6.4],
    look: [0, 0.7, 0],
    fov: pose.fov,
  };
}

export function finaleCamera(category) {
  if (category === 'tall') return { pos: [0, 1.05, 8.4], look: [0, 0.95, 0], fov: 50 };
  if (category === 'square') return { pos: [0.15, 1.05, 10.2], look: [0, 0.85, 0], fov: 44 };
  return { pos: [0.2, 1.12, 11.4], look: [0, 0.82, 0], fov: 38 };
}

export function formationSlots(category) {
  const radius = category === 'tall' ? 1.02 : category === 'square' ? 1.28 : 1.46;
  const gap = category === 'tall' ? 1.22 : 1.48;
  const lift = category === 'tall' ? 0.72 : 0.95;
  const yaw = 0.42;
  const slots = [];
  for (let layer = 0; layer < 3; layer += 1) {
    for (let corner = 0; corner < 3; corner += 1) {
      const angle = (corner / 3) * Math.PI * 2 + layer * (Math.PI / 3) - Math.PI / 2;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      const y = (1 - layer) * gap + lift;
      const xr = x * Math.cos(yaw) - z * Math.sin(yaw);
      const zr = x * Math.sin(yaw) + z * Math.cos(yaw);
      slots.push([xr, y, zr]);
    }
  }
  return slots;
}

export const LINKS = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [5, 6], [6, 7], [7, 8],
  [0, 5], [1, 6], [2, 7], [3, 8],
  [4, 8], [5, 1], [6, 2],
];
