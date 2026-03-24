const GRID_W = 5;
const GRID_D = 5;
const GRID_H = 20;

const PIECES = [
  { name: 'I', color: 0x00ffff, blocks: [{x:0,y:0,z:0},{x:1,y:0,z:0},{x:2,y:0,z:0},{x:3,y:0,z:0}] },
  { name: 'L', color: 0xff8c00, blocks: [{x:0,y:0,z:0},{x:1,y:0,z:0},{x:2,y:0,z:0},{x:2,y:1,z:0}] },
  { name: 'J', color: 0x0000ff, blocks: [{x:0,y:0,z:0},{x:1,y:0,z:0},{x:2,y:0,z:0},{x:0,y:1,z:0}] },
  { name: 'O', color: 0xffff00, blocks: [{x:0,y:0,z:0},{x:1,y:0,z:0},{x:0,y:1,z:0},{x:1,y:1,z:0}] },
  { name: 'S', color: 0x00ff00, blocks: [{x:1,y:0,z:0},{x:2,y:0,z:0},{x:0,y:1,z:0},{x:1,y:1,z:0}] },
  { name: 'Z', color: 0xff0000, blocks: [{x:0,y:0,z:0},{x:1,y:0,z:0},{x:1,y:1,z:0},{x:2,y:1,z:0}] },
  { name: 'T', color: 0x800080, blocks: [{x:0,y:0,z:0},{x:1,y:0,z:0},{x:2,y:0,z:0},{x:1,y:1,z:0}] },
  { name: 'Tower', color: 0xff00ff, blocks: [{x:0,y:0,z:0},{x:0,y:0,z:1},{x:0,y:0,z:2}] },
  { name: 'Corner3D', color: 0x00ff88, blocks: [{x:0,y:0,z:0},{x:1,y:0,z:0},{x:0,y:1,z:0},{x:0,y:0,z:1}] },
  { name: 'L3D', color: 0xff4488, blocks: [{x:0,y:0,z:0},{x:1,y:0,z:0},{x:2,y:0,z:0},{x:0,y:0,z:1}] },
];

module.exports = { GRID_W, GRID_D, GRID_H, PIECES };
