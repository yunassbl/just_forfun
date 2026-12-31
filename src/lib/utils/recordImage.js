import { ballColor } from "./ballColor.js";

// 오늘의 기록을 1080px 너비의 그림 한 장으로 그린다. 높이는 카드 수를 따른다.
const WIDTH = 1080;
const PAD = 60;
const GAP = 18;
const CARD_TOP = 520;
const CARD_HEIGHT = 229;
const HEADING = 'Jua, "Apple SD Gothic Neo", sans-serif';
const BODY = '"IBM Plex Sans KR", "Apple SD Gothic Neo", sans-serif';

// 화면에 있는 캐릭터를 지금 테마의 색으로 채운 그림으로 바꾼다.
async function toImage(svg) {
  const colors = getComputedStyle(svg);
  const shapes = svg.querySelectorAll("*");
  const copy = svg.cloneNode(true);
  copy.querySelectorAll("*").forEach((shape, i) => {
    if (getComputedStyle(shapes[i]).display === "none") shape.remove();
  });
  const { width, height } = svg.viewBox.baseVal;
  copy.setAttribute("width", width * 4);
  copy.setAttribute("height", height * 4);
  const source = new XMLSerializer().serializeToString(copy)
    .replace(/var\((--[\w-]+)\)/g, (_, name) => colors.getPropertyValue(name).trim());
  const image = new Image();
  image.src = `data:image/svg+xml,${encodeURIComponent(source)}`;
  await image.decode();
  return image;
}

export async function drawRecordImage(main, played, total, dateLabel) {
  // 사파리는 스타일이 오기 전에 이 코드를 실행하기도 한다. 색과 글꼴을 읽을 수 있을 때까지 기다린다.
  if (document.readyState !== "complete") {
    await new Promise((resolve) => window.addEventListener("load", resolve, { once: true }));
  }

  const rows = [...played];
  const lead = rows[0].score ? rows.shift() : null; // 운세 점수가 있으면 크게 보여준다.
  const footer = `오늘 ${played.length}개 ${played.length === total ? "다 했다" : "하고 놀았어"}! 너도 해봐`;
  const headline = lead?.detail ?? "오늘도 잘 놀았네!";

  // 웹폰트는 화면에 나온 글자만 받아져 있어서 그릴 글자를 모두 알려주고 기다린다. 못 받으면 기본 글꼴로 그린다.
  const letters = [footer, headline, dateLabel, location.host, "그냥 뭐하지? 오늘의 행운 포인트 기록 0123456789점개%…",
    ...rows.flatMap(({ label, title, detail }) => [label, title, detail])].join("");
  await Promise.all([`44px ${HEADING}`, `500 28px ${BODY}`, `600 28px ${BODY}`]
    .map((font) => document.fonts.load(font, letters).catch(() => {})));

  const [logo, hero, ...faces] = await Promise.all([".brand svg", ".face svg", ...rows.map(({ name }) => `[data-menu="${name}"] svg`)]
    .map((selector) => toImage(main.querySelector(selector))));

  const cardsBottom = CARD_TOP + Math.ceil(rows.length / 2) * (CARD_HEIGHT + GAP);
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = cardsBottom + 111;
  const ctx = canvas.getContext("2d");
  const color = (name, element = main) => getComputedStyle(element).getPropertyValue(name).trim();

  // y는 글자 밑선이다. 자리를 넘치면 작게 쓰고, 그래도 넘치면 줄인다.
  function write(text, x, y, size, { font = HEADING, weight = 400, fill = color("--text"), max = WIDTH - PAD * 2, align = "left" } = {}) {
    const fits = () => {
      ctx.font = `${weight} ${size}px ${font}`;
      return ctx.measureText(text).width <= max;
    };
    const smallest = size * 0.65;
    while (!fits() && size > smallest) size -= 1;
    if (!fits()) {
      const all = [...text];
      while (all.length > 1 && !fits()) {
        all.pop();
        text = `${all.join("").trimEnd()}…`;
      }
    }
    ctx.textAlign = /** @type {CanvasTextAlign} */ (align);
    ctx.fillStyle = fill;
    ctx.fillText(text, x, y);
    return ctx.measureText(text).width;
  }
  function box(x, y, width, height, radius, fill) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, radius);
    ctx.fill();
  }

  ctx.fillStyle = color("--poster");
  ctx.fillRect(0, 0, WIDTH, canvas.height);

  ctx.drawImage(logo, PAD, 56, 68, 68);
  write("그냥 뭐하지?", PAD + 86, 106, 44);
  write(dateLabel, WIDTH - PAD, 102, 34, { font: BODY, weight: 600, align: "right" });

  // 캐릭터 그림은 양옆에 빈 자리가 있어서 몸통이 오른쪽 여백에 맞게 옮긴다.
  ctx.drawImage(hero, 642, 146, 480, 480 * hero.height / hero.width);
  write(lead ? "오늘의 행운 포인트" : "오늘의 기록", PAD, 186, 36, { font: BODY, weight: 600 });
  const number = write(String(lead?.score ?? played.length), PAD - 6, 390, 224, { fill: color("--highlight") });
  write(lead ? "점" : "개", PAD + number, 390, 84, { fill: color("--highlight") });
  write(headline, PAD, 482, 38, { font: BODY, weight: 600 });

  rows.forEach(({ name, label, title, detail, numbers }, i) => {
    const card = main.querySelector(`[data-menu="${name}"]`);
    const alone = i === rows.length - 1 && i % 2 === 0;
    const width = alone ? WIDTH - PAD * 2 : (WIDTH - PAD * 2 - GAP) / 2;
    const x = PAD + (i % 2) * (width + GAP);
    const y = CARD_TOP + Math.floor(i / 2) * (CARD_HEIGHT + GAP);
    const max = width - 64;
    box(x, y, width, CARD_HEIGHT, 48, color("--tile", card) || color("--panel", card));
    write(label, x + 32, y + 60, 36, { fill: color("--accent", card) });
    ctx.drawImage(faces[i], x + width - 136, y + 22, 108, 66);
    if (numbers) {
      numbers.forEach((value, index) => {
        const left = x + 32 + index * 62;
        box(left, y + 106, 56, 56, 28, color(ballColor(value)));
        write(String(value), left + 28, y + 144, 28, { fill: color("--ink"), align: "center" });
      });
    } else {
      write(title, x + 32, y + 152, 46, { max });
    }
    if (detail) write(detail, x + 32, y + 200, 28, { font: BODY, weight: 500, max });
  });

  write(footer, PAD, cardsBottom + 54, 44, { max: 600 });
  write(location.host, WIDTH - PAD, cardsBottom + 52, 30, { font: BODY, weight: 600, max: 350, align: "right" });

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("그림을 만들지 못함"))), "image/png");
  });
}
