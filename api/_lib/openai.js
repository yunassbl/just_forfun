export const MODEL = "gpt-6-luna";

// 화면은 글자를 그대로 보여주므로 마크다운의 굵은 글씨와 제목 기호를 지운다. 문장을 잇는 줄표는 쉼표로 바꾼다.
export function plainText(content) {
  return (content ?? "").replace(/\*\*|^#{1,6}[ \t]+/gm, "").replace(/[ \t]*—[ \t]*/g, ", ").trim();
}

export async function requestCompletion({ maxTokens, timeoutMs = 18000, ...payload }) {
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
    },
    body: JSON.stringify({
      model: MODEL,
      // 이 모델은 Chat Completions에서 추론을 꺼야 함수 호출을 쓸 수 있다.
      reasoning_effort: "none",
      max_completion_tokens: maxTokens,
      ...payload,
    }),
    // 클라이언트가 대기를 끝내기 전에 실패 처리와 횟수 반환을 마친다.
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    const code = body?.error?.code || body?.error?.type;
    // error.message에는 인증 키 일부가 포함될 수 있어 오류 식별자만 사용한다.
    const detail = typeof code === "string" && /^[a-z0-9_.-]{1,80}$/i.test(code)
      && !/^sk-/i.test(code) && code !== process.env.OPENAI_API_KEY ? ` ${code}` : "";
    throw new Error(`OpenAI 요청 실패 (HTTP ${response.status}${detail})`);
  }
  const data = await response.json();
  const { message, finish_reason: finish } = data?.choices?.[0] ?? {};
  if (!message) throw new Error("OpenAI 응답 없음");
  // 잘리거나 거절된 답변을 오늘의 결과로 저장하지 않게 실패로 처리한다.
  if (message.refusal || finish === "length" || finish === "content_filter") {
    throw new Error(`OpenAI 답변 미완성 (${message.refusal ? "refusal" : finish})`);
  }
  return message;
}
