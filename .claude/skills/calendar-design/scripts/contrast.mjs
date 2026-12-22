/** Prints the WCAG contrast of color pairs: node contrast.mjs <text> <background> [<text> <background> ...] */
const luminance = (hex) =>
  [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);

const colors = process.argv.slice(2);
if (!colors.length || colors.length % 2 || colors.some((c) => !/^#[0-9a-f]{6}$/i.test(c))) {
  console.error('Give pairs of six-digit colors, such as: #17233a #ffffff');
  process.exit(1);
}
for (let i = 0; i < colors.length; i += 2) {
  const [light, dark] = [luminance(colors[i]), luminance(colors[i + 1])].sort((a, b) => b - a);
  const ratio = (light + 0.05) / (dark + 0.05);
  console.log(`${colors[i]} on ${colors[i + 1]}  ${ratio.toFixed(2)}:1  ${ratio >= 4.5 ? 'text' : ratio >= 3 ? 'dots, icons and large text only' : 'FAILS'}`);
}
