// 공유 창이 없는 브라우저에서는 복사한다. 복사했으면 true를 돌려준다.
export async function shareText(title, text) {
  if (navigator.share) {
    await navigator.share({ title, text });
    return false;
  }
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return true;
  }
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.focus();
  textarea.select();
  try {
    if (!document.execCommand("copy")) throw new Error("복사 실패");
  } finally {
    textarea.remove();
  }
  return true;
}
