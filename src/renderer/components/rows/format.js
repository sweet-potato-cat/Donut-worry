export function formatDateTime(value, fallback = '') {
  if (!value) return fallback
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return fallback
  return date.toLocaleString('ko-KR', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  })
}

// ipcRenderer.invoke는 메인 쪽 오류 메시지 앞에 호출 정보를 덧붙인다
export function cleanIpcError(err) {
  return String(err?.message ?? err).replace(
    /^Error invoking remote method '[^']+': (Error: )?/,
    ''
  )
}
