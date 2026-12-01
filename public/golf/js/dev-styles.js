// Invented sample styles for previewing the builder's vocabulary on the dev page (?styles=1).
// None of these describe the real building they are put on; they exist only to show each option.
export const STYLE_SAMPLES = [
  { form: 'ranch', wall: 'stucco', wallColour: '#f0ece2', trim: '#f5f3ed', roof: 'hip', roofColour: '#b4633c', roofMaterial: 'tile', ridge: 'along-street',
    garage: { type: 'attached', doors: 1, wide: true, side: 'left', faces: 'street', colour: '#e3ddce' }, porch: 'stoop', chimney: 'none', door: '#6b4a2b', windows: 'picture', shrubs: 'few' },
  { form: 'raised-ranch', wall: 'siding', wallColour: '#b8c4cc', wall2: { material: 'brick', colour: '#a3644b', where: 'lower' }, trim: '#f5f3ed', roof: 'gable', roofColour: '#4b4b4d',
    ridge: 'along-street', garage: { type: 'tuck-under', doors: 1, wide: true, side: 'left', faces: 'street', colour: '#f1efe7' }, porch: 'stoop', door: '#7c2b27', windows: 'mixed' },
  { form: 'split-level', wall: 'siding', wallColour: '#d8cbab', wall2: { material: 'stone', colour: '#9b9182', where: 'lower' }, trim: '#f1efe7', roof: 'gable', roofColour: '#5f5149',
    garage: { type: 'attached', doors: 2, wide: true, side: 'right', faces: 'street', colour: '#f1efe7' }, porch: 'stoop', door: '#2f3b31', windows: 'mixed', chimney: 'stone', chimneySide: 'centre' },
  { form: 'bungalow', wall: 'siding', wallColour: '#e6d9a8', trim: '#f5f3ed', roof: 'gable', roofColour: '#57504a', ridge: 'toward-street', frontGable: true,
    garage: { type: 'detached', doors: 1 }, porch: 'full', porchPosts: '#f5f3ed', door: '#7c2b27', windows: 'tall', shutters: null, details: ['picket-rail'] },
  { form: 'ranch', wall: 'brick', wallColour: '#b27c5b', wall2: { material: 'siding', colour: '#ebe7dc', where: 'accent' }, roof: 'gable', roofColour: '#6c6661', frontGable: true,
    garage: { type: 'attached', doors: 2, wide: false, side: 'left', faces: 'side', colour: '#ebe7dc' }, porch: 'portico', columns: 2, chimney: 'brick', chimneySide: 'right', door: '#703b2d', windows: 'bay', bay: 'centre', details: ['lamp-post', 'sidelights'] },
  { form: 'duplex', wall: 'siding', wallColour: '#a9b6bf', trim: '#f5f3ed', roof: 'gable', roofColour: '#4f453d', garage: { type: 'attached', doors: 2, wide: false, side: 'centre', faces: 'street', colour: '#f1efe7' }, porch: 'stoop', door: '#3b3b3b', windows: 'small' },
  { form: 'mobile', wall: 'metal', wallColour: '#e3e5df', roof: 'gable', roofColour: '#9a9a96', roofMaterial: 'metal', garage: { type: 'carport', doors: 1, side: 'right' }, porch: 'stoop', door: '#6b5b4b', windows: 'small' },
  { form: 'one-and-half', wall: 'wood', wallColour: '#7f5f45', roof: 'gambrel', roofColour: '#3d3d3f', dormers: { count: 3, style: 'shed' }, garage: { type: 'none', doors: 0 }, porch: 'full', door: '#20304b', windows: 'mixed', details: ['cupola'] },
];
