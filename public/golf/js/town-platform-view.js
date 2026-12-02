export function drawPlatform(c, g) {
  const w = 640,
    h = 276;
  c.fillStyle = '#1c292d';
  c.fillRect(0, 0, w, h);
  c.fillStyle = '#33494c';
  c.fillRect(20, 19, 600, 161);
  c.fillStyle = '#806952';
  c.fillRect(20, 167, 600, 17);
  c.fillStyle = '#273338';
  c.fillRect(45, 174, 550, 6);
  for (const x of [156, 476]) {
    c.fillStyle = '#acb3aa';
    c.fillRect(x, 35, 8, 138);
    c.fillRect(x - 20, 169, 47, 5);
    c.fillStyle = '#46565a';
    for (let y = 47; y < 157; y += 13) c.fillRect(x + 2, y, 4, 4);
  }
  c.fillStyle = '#a8aea6';
  c.fillRect(156, 35, 328, 6);
  const raised = g.phase === 'rack' ? 33 : 0,
    barY = 94 - raised;
  c.fillStyle = '#d8aa8b';
  c.beginPath();
  c.arc(320, 83, 13, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#d48557';
  c.fillRect(304, 96, 32, 41);
  c.strokeStyle = '#26373c';
  c.lineWidth = 9;
  c.lineCap = 'round';
  for (const side of [-1, 1]) {
    c.beginPath();
    c.moveTo(320 + side * 10, 135);
    c.lineTo(320 + side * 16, 151);
    c.lineTo(320 + side * 20, 166);
    c.stroke();
    c.strokeStyle = '#d9ab8e';
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(320 + side * 14, 102);
    c.lineTo(320 + side * 32, barY + 17);
    c.lineTo(320 + side * 43, barY);
    c.stroke();
    c.strokeStyle = '#26373c';
    c.lineWidth = 9;
  }
  c.lineCap = 'butt';
  c.fillStyle = '#c5ccc3';
  c.fillRect(163, barY - 2, 314, 5);
  for (const side of [-1, 1])
    for (let i = 0; i < 3; i++) {
      const x = 320 + side * (95 + i * 10);
      c.fillStyle = ['#4f8682', '#e3af64', '#b6b9af'][i];
      c.fillRect(x - 4, barY - 20 + i * 3, 8, 40 - i * 6);
    }
  const x = 48,
    width = 544,
    y = 209;
  c.fillStyle = '#0c1b22';
  c.fillRect(x, y, width, 25);
  c.fillStyle = '#d4ae62';
  c.fillRect(x + (g.target - g.window) * width, y, g.window * 2 * width, 25);
  c.fillStyle = '#467167';
  c.fillRect(x + g.target * width - 3, y, 6, 25);
  const pos = x + g.position * width;
  c.strokeStyle = '#e7e9d9';
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(pos, y - 5);
  c.lineTo(pos, y + 28);
  c.stroke();
  c.fillStyle = '#e2e5d8';
  c.font = 'bold 13px system-ui';
  c.textAlign = 'left';
  c.fillText(g.phase === 'rack' ? 'RACK' : g.phase === 'finished' ? 'SET COMPLETE' : 'LIFT', x, 201);
  for (let i = 0; i < 6; i++) {
    c.fillStyle = i >= g.results.length ? '#405257' : g.results[i] ? '#8fc0a4' : '#cf8975';
    c.fillRect(x + i * 20, 249, 14, 6);
  }
}
