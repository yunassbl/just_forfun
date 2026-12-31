// JSON 파싱 오류에는 원문 일부가, 네트워크 오류에는 요청 URL이 들어갈 수 있다.
export function logMessage(err) {
  if (err instanceof SyntaxError) return "외부 응답 JSON 파싱 실패";
  const message = err?.message;
  if (typeof message !== "string" || !message) return "알 수 없는 오류";

  const secrets = [
    process.env.OPENAI_API_KEY,
    process.env.KAKAO_REST_KEY,
    process.env.YOUTUBE_API_KEY,
    process.env.UPSTASH_REDIS_REST_TOKEN,
  ];
  if (secrets.some((key) => key && message.includes(key)) ||
      /https?:\/\/|\bBearer\s|\bsk-/i.test(message)) {
    return "외부 요청 실패 (민감 정보 생략)";
  }
  return message.replace(/[\r\n]/g, " ").slice(0, 200);
}

// Redis SDK의 오류 문구에는 보낸 명령(기기 번호, 이름, 답변)이 그대로 들어 있어 종류만 남긴다.
export function redisErrorCode(err) {
  const message = String(err?.message);
  if (/max (daily )?requests? limit/i.test(message)) return "Upstash 사용량 초과";
  const code = message.match(/^(Command (\d+ \[ \w+ \] )?failed: )?([A-Z]{3,20})\b/)?.[3] ?? err?.cause?.code;
  return [err?.name, code].filter((part) => /^[A-Za-z_]{1,40}$/.test(part)).join(" ") || "알 수 없는 오류";
}
