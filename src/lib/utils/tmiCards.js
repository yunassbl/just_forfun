// 카드의 첫 줄은 사실이고 다음 줄은 GPT가 붙인 한마디다.
export function splitComment(text) {
  const [fact, ...comment] = text.split("\n");
  return { fact, comment: comment.join("\n").trim() };
}

// 줄 맨 앞의 목록 번호만 구분자로 쓴다. 소수나 문장 중간 숫자는 본문이다.
export function splitTmiCards(text) {
  const markers = [...text.matchAll(/^[ \t]*(\d+)[.)](?!\d)[ \t]*/gm)];
  if (!markers.length) return [{ number: "", text }];

  return markers.map((marker, i) => {
    const intro = i === 0 ? text.slice(0, marker.index) : "";
    const body = text.slice(marker.index + marker[0].length, markers[i + 1]?.index);
    return { number: marker[1], text: (intro + body).trim() };
  });
}
