// What the experiments draw with on their navy panel. Four colours that stay apart for
// colour-blind readers too (checked against the panel), each also given its own dash or shape.
export const panel = { cloud: '#fffdf6', saffron: '#ffb938', sea: '#5fd0c5', coral: '#ff7d5c', faint: '#b9c7e2', deep: '#0d1830', navy: '#14213a', wash: '#1d3a66' } as const;
// the ink of the mountain map, on top of its height colours
export const map = { closed: '#233446', hatch: '#ddc2a3', seen: '#123a4a', halo: '#fff8dd', route: '#b52c14', aim: '#891448' } as const;
// the height of a wave: below, at and above zero (--low, --mid and --high in demo.css)
export const negative = '#21b8bf', center = '#faf0ce', positive = '#ea653e';
export const face = (px: number, weight = 500) => `${weight} ${px}px Ysabeau, sans-serif`;
